const {
    Mail,
    Token
} = require('../database/models');

require('dotenv').config();

const {
    InlineKeyboard,
    Telegram,
    InlineKeyboardBuilder,
    MessageContext,
    Markdown,
    MediaSource,
    KeyboardBuilder
} = require('puregram');
const { getUsersList } = require('../services/exportService');
const { getUser } = require('../services/userService');
const { isVip } = require('../utils/utils');

const telegram = Telegram.fromToken(process.env.TELEGRAM_BOT_TOKEN);

const adminIds = new Set(
    process.env.ADMINS ?
    process.env.ADMINS.split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id)) : []
);

async function execute(context, slug, params = "no parameters") {
    try {
        const commands = require('./');
        const commandInfo = commands[slug];

        if (!commandInfo) {
            throw new Error(`Command "${slug}" not found.`);
        }

        const userId = context.from.id;
        const isAdmin = adminIds.has(userId);

        if (commandInfo.access === 'admin' && !isAdmin) {
            console.warn(`User ${userId} attempted to execute admin command "${slug}" without permission.`);
            return;
        }

        if (typeof commandInfo.execute !== 'function') {
            throw new Error(`Command "${slug}" does not have an execute function.`);
        }

        return await commandInfo.execute(context, params);
    } catch (error) {
        console.error(`Error executing command "${slug}":`, error);
        throw error; // Можно обработать ошибку на более высоком уровне
    }
}

async function handleCallbackCommand(context) {
    const commandName = context.queryPayload.command;

    const specialHandlers = {
        "not_are_robot": () => execute(context, "start"),
        "sendQuestion": async () => {
            const sender = context.queryPayload.sender;
            let user = await getUser(context.from.id);

            await Promise.all([
                context.answerCallbackQuery(),
                
            ]);

            return context.scene.enter("sendQuestion", {
                state: {
                    recipientId: sender
                }
            });
        },
        "createDistribution": () => context.scene.enter("createDistribution"),
        "mailing": async () => {
            await Promise.all([
                execute(context, 'mailing'),
            ]);
        },
        "mailingMenu": async () => {
            await Promise.all([
                context.answerCallbackQuery({
                    text: 'Менеджер рассылок.'
                }),
                execute(context, 'mailingMenu', {
                    id: context.queryPayload.id
                }),
            ]);
        },
        "export": async () => {
            let params = context.queryPayload.type == 'alive' ? {
                where: {
                    alive: true
                }
            } : {};
            await Promise.all([
                getUsersList(context, params),
                context.message.editMessageText('Выгружаю пользователей...')
            ])
        },
        "buy": async () => {
            await Promise.all([
                execute(context, "buy", false),
                context.answerCallbackQuery({ text: "Оплата" })
            ])
        },
        "deleteMessage": async () => {
            await Promise.all([
                context.message.deleteMessage().catch(error => console.log(error)),
                context.answerCallbackQuery({ text: "Вы Отказались" })
            ])
        },
        "cancel": async () => {
    try {
        
        const tokens = await Token.findAll({
            where: {
                tgId: context.from.id
            }
        });

        if (tokens && tokens.length > 0) {
            await Token.destroy({
                where: {
                    tgId: context.from.id
                }
            });
            
            await context.message.send('Ваша подписка отменена.');
        } else {
            await context.message.send('У вас нет активных подписок.');
        }
    } catch (error) {
        console.error('Error unsubscribing:', error);
        await context.message.send('Произошла ошибка при отмене подписки. Пожалуйста, попробуйте позже.');
    }
        },
        "author": async () => {
            let user = await getUser(context.from.id);

            let author = context.queryPayload.sender;
            let partner = await getUser(author);

            if(!isVip(user)) {
                //execute(context, "buy", false);
                return context.message.send(`<b>👉 Стоимость пробной подписки 9 ₽ за 1 день доступа.</b>\n\nВыбирая любой из тарифов, вы соглашаетесь с автоматической пролонгацией 299 ₽ каждые 3 дня по истечению оплаченного периода. Возможно частичное списание 99 ₽ за 1 день доступа.\n\nПродолжая оплату, вы соглашаетесь с <a href="https://sms.evocloud.su/terms">условиями пользования</a>.`, {
                    parse_mode: "HTML",
                    reply_markup: new InlineKeyboardBuilder()
                        .textButton({ text: "✅ Продолжить оплату", payload: { command: "buy" }})
                        .row()
                        .textButton({ text: "Отказаться", payload: { command: "deleteMessage" }})
                })
            }

            let text = `🔗 Вот ${partner.username == "" ? Markdown.url(`ссылка`, `tg://user?id=${partner.tgId}`) : Markdown.escape(`ссылка @${partner.username}`)} на аккаунт вашего поклонника.`;
            await context.message.send(text, {
                parse_mode: "Markdown"
            })
        },
        "buy": async () => {
            console.log(context)
            await telegram.api.editMessageReplyMarkup({
                chat_id: context.from.id,
                message_id: context.message.id,
                reply_markup: new InlineKeyboardBuilder()
                        .textButton({ text: "Вы согласились", payload: { command: "empty" }})
            })

            await Promise.all([
                context.answerCallbackQuery({ text: "Переход к оплате." }),
                execute(context, "buy", false)
            ])
        },
        "exportMenu": async () => {
            await execute(context, "exportMenu")
        },
        "deleteMail": async () => {
            try {
                await telegram.api.deleteMessage({
                    chat_id: context.from.id,
                    message_id: context.session.previewMessageId
                })
            } catch (error) {

            }

            await Mail.destroy({
                where: {
                    id: context.queryPayload.id
                }
            });

            return Promise.all([
                execute(context, 'mailing'),
                context.answerCallbackQuery({
                    text: 'Управление рассылкой.'
                }),
            ])
        },
        "mailStatus": async () => {

            let mail = await Mail.findOne({
                where: {
                    id: context.queryPayload.id
                },
                attributes: {
                    exclude: ['users']
                }
            });


            if (mail.status === 'на паузе') {
                mail.status = 'в очереди'
            } else if (mail.status === 'рассылает') {
                mail.status = 'на паузе'
            }

            await Promise.all([
                context.answerCallbackQuery({
                    text: 'Обновление статуса.'
                }),
                Mail.update(mail, {
                    where: {
                        id: context.queryPayload.id
                    }
                }).catch(error => console.log(error)),
                context.message.delete()
            ]);

            await execute(context, 'mailingMenu', {
                id: context.queryPayload.id
            });
        },

    };

    if (specialHandlers[commandName]) {
        return await specialHandlers[commandName]();
    }

    try {
        const commands = require('./');
        if (commands[commandName]) {
            return await handleStandardCommand(context, commandName);
        }
    } catch (error) {
        console.error(`Error handling command "${commandName}":`, error);
    }
}

async function handleStandardCommand(context, command) {
    return Promise.all([
        execute(context, command),
        context.answerCallbackQuery()
    ]);
}

module.exports = {
    execute,
    handleCallbackCommand
};