const { MessageContext, InlineKeyboard, Telegram, MediaSource, KeyboardBuilder, Markdown } = require("puregram");

require('dotenv').config();

const telegram = Telegram.fromToken(process.env.TELEGRAM_BOT_TOKEN);

const startCommand = async (context) => {

    let keyboard = InlineKeyboard.keyboard([
        [
            InlineKeyboard.copyButton({
                text: '🔗 Скопировать ссылку',
                copy: `https://t.me/${process.env.BOTNAME}?start=sendQuestion-${context.from.id}`
            })
        ],
        [
            InlineKeyboard.urlButton({
                text: "📩 Поделиться ссылкой",
                url: `https://telegram.me/share/url?url=https://t.me/${process.env.BOTNAME}?start=sendQuestion-${context.from.id}`
            })
        ],
        [
            InlineKeyboard.textButton({
                text: "👥 Добавить бота в чат",
                payload: { command: 'addBotToChat' }
            }),
            InlineKeyboard.textButton({
                text: "📊 Статистика",
                payload: { command: 'userStatistics' }
            })
        ]
    ])
    
    let messageParams = {
        parse_mode: "Markdown",
        reply_markup: keyboard,
        link_preview_options: {
            is_disabled: true
        }
    };

    let text = `👇 *Это твоя ссылка:*\n\nhttps://t.me/${Markdown.escape(process.env.BOTNAME)}?start=sendQuestion-${context.from.id}\n\n✉️ *Поставь ссылку в био, выложи ее в свой личный блог, отправь ее друзьям и знакомым.*\n\n_Чем больше людей, тем больше вопросов!_`;

    try {
        if (context instanceof MessageContext) {
            await telegram.api.sendSticker({
                chat_id: context.from.id,
                sticker: MediaSource.path(`${__dirname}/sticker.tgs`),
                reply_markup: new KeyboardBuilder()
                    .textButton("⭐️ Начать получать вопросы")
                    .row()
                    .textButton("❓ Как получать вопросы?")
                    .row()
                   // .textButton("🖖 Позвать друзей")
                    .resize()

            }).catch(e => console.error("Ошибка при отправке стикера:", e));

            await context.send(text, messageParams)
                .catch(e => console.error("Ошибка при отправке сообщения:", e));
        } else {
            await context.message.editMessageText(text, messageParams)
                .catch(async e => {
                    console.error("Ошибка при редактировании сообщения:", e);
                    
                    await context.message.delete()
                        .catch(de => console.error("Ошибка при удалении сообщения:", de));
                    
                    await context.message.send(text, messageParams)
                        .catch(se => console.error("Ошибка при повторной отправке сообщения:", se));
                });
        }
    } catch (error) {
        console.error("Необработанная ошибка:", error);
    }
};

module.exports = {
    execute: startCommand,
    access: "user"
};
