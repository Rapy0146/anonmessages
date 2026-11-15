let {
    StepScene
} = require('@puregram/scenes');

const {
    InlineKeyboardBuilder,
    Telegram,
    MessageContext,
    PhotoAttachment,
    MediaSource
} = require("puregram");

const { execute } = require('../../commands/command');

const { randomBytes } = require('crypto');
const { sendPost } = require('../../utils/utils');
const { Mail, User } = require('../../database/models');

const moment = require('moment-timezone');
const { Op } = require('sequelize');

require('dotenv').config();

const telegram = new Telegram({
    token: process.env.TELEGRAM_BOT_TOKEN,
});

module.exports = new StepScene(
    'createDistribution', [
        async (context) => {
            if (context.is('callback_query') && context.queryPayload.scene === "exit") {
                await Promise.all([
                    context.answerCallbackQuery({
                        text: "😳 Оk"
                    }),
                    execute(context, "mailing")
                ])

                return context.scene.leave()
            }

            // Инициализация массива выбранных языков
            context.scene.state.language_codes = context.scene.state.language_codes || [];

            if (context.is('callback_query') && context.queryPayload.language_code) {
                const selectedCode = context.queryPayload.language_code;

                // Переключение выбора языка
                if (context.scene.state.language_codes.includes(selectedCode)) {
                    context.scene.state.language_codes = context.scene.state.language_codes.filter(code => code !== selectedCode);
                } else {
                    context.scene.state.language_codes.push(selectedCode);
                }

                await context.answerCallbackQuery({
                    text: `Вы ${context.scene.state.language_codes.includes(selectedCode) ? 'выбрали' : 'отменили выбор'} язык: ${selectedCode}`,
                });

                // Обновление сообщения с текущим выбором
                let text = '🌐 *Выберите language_code для рассылки.*\n\n';

                if (context.scene.state.language_codes.length > 0) {
                    // Получение количества пользователей и расчет времени
                    const userCount = await User.count({
                        where: {
                            languageCode: {
                                [Op.in]: context.scene.state.language_codes
                            },
                            alive: true
                        }
                    });

                    const messagesPerSecond = 50; // Скорость отправки сообщений
                    const estimatedTimeSeconds = Math.ceil(userCount / messagesPerSecond);
                    const estimatedTime = formatEstimatedTime(estimatedTimeSeconds);

                    text += `Выбранные языки: ${context.scene.state.language_codes.join(', ')}\n`;
                    text += `👥 Пользователей для рассылки: ${userCount}\n`;
                    text += `⏳ Примерное время рассылки: ${estimatedTime}`;
                } else {
                    text += 'Ничего не выбрано.';
                }

                // Обновление клавиатуры
                let keyboard = new InlineKeyboardBuilder();

                const languageCodes = [
                    'en', 'ru', 'az', 'hy', 'be', 'kz', 'kk', 'ky',
                    'ro', 'tg', 'tk', 'uz', 'uk'
                ];

                // Разбиваем кнопки на ряды по 4
                for (let i = 0; i < languageCodes.length; i += 4) {
                    const rowCodes = languageCodes.slice(i, i + 4);
                    for (const code of rowCodes) {
                        const isSelected = context.scene.state.language_codes.includes(code);
                        keyboard.textButton({
                            text: `${isSelected ? '✅ ' : ''}${code}`,
                            payload: { language_code: code }
                        });
                    }
                    keyboard.row();
                }

                keyboard
                    .textButton({ text: '➡️ Далее', payload: { scene: 'next' } })
                    .textButton({ text: '↩️ Назад', payload: { scene: 'exit' } });

                let params = {
                    parse_mode: "Markdown",
                    reply_markup: keyboard
                };

                await telegram.api.editMessageText({
                    chat_id: context.from.id,
                    message_id: context.scene.state.messageId,
                    text,
                    ...params,
                });

                return;
            }

            if (context.is('callback_query') && context.queryPayload.scene === 'next') {
                if (context.scene.state.language_codes.length === 0) {
                    await context.answerCallbackQuery({
                        text: 'Выберите хотя бы один language_code.',
                        show_alert: true,
                    });
                    return;
                }

                // Получение количества пользователей и расчет времени
                const userCount = await User.count({
                    where: {
                        languageCode: {
                            [Op.in]: context.scene.state.language_codes
                        },
                        alive: true
                    }
                });

                if (userCount === 0) {
                    await context.answerCallbackQuery({
                        text: 'Нет пользователей с выбранными language_code.',
                        show_alert: true,
                    });
                    return;
                }

                const messagesPerSecond = 50; // Скорость отправки сообщений
                const estimatedTimeSeconds = Math.ceil(userCount / messagesPerSecond);
                const estimatedTime = formatEstimatedTime(estimatedTimeSeconds);

                let confirmationText = '🌐 *Подтверждение выбора language_code для рассылки.*\n\n';
                confirmationText += `Выбранные языки: ${context.scene.state.language_codes.join(', ')}\n`;
                confirmationText += `👥 Пользователей для рассылки: ${userCount}\n`;
                confirmationText += `⏳ Примерное время рассылки: ${estimatedTime}\n\n`;
                confirmationText += 'Нажмите "✅ Подтвердить", чтобы перейти к следующему шагу.';

                let confirmationKeyboard = new InlineKeyboardBuilder()
                    .textButton({ text: '✅ Подтвердить', payload: { scene: 'confirm_languages' } })
                    .textButton({ text: '↩️ Назад', payload: { scene: 'back_to_selection' } });

                await context.answerCallbackQuery({
                    text: 'Подтверждение выбора.',
                });

                await telegram.api.editMessageText({
                    chat_id: context.from.id,
                    message_id: context.scene.state.messageId,
                    text: confirmationText,
                    parse_mode: "Markdown",
                    reply_markup: confirmationKeyboard
                });

                return;
            }

            if (context.is('callback_query') && context.queryPayload.scene === 'confirm_languages') {
                await context.answerCallbackQuery({
                    text: 'Вы перешли к следующему шагу.',
                });

                return context.scene.step.next();
            }

            if (context.is('callback_query') && context.queryPayload.scene === 'back_to_selection') {
                await context.answerCallbackQuery({
                    text: 'Вернуться к выбору языков.',
                });

                let text = '🌐 *Выберите language_code для рассылки.*\n\n';

                if (context.scene.state.language_codes.length > 0) {
                    // Получение количества пользователей и расчет времени
                    const userCount = await User.count({
                        where: {
                            languageCode: {
                                [Op.in]: context.scene.state.language_codes
                            },
                            alive: true
                        }
                    });

                    const messagesPerSecond = 50; // Скорость отправки сообщений
                    const estimatedTimeSeconds = Math.ceil(userCount / messagesPerSecond);
                    const estimatedTime = formatEstimatedTime(estimatedTimeSeconds);

                    text += `Выбранные языки: ${context.scene.state.language_codes.join(', ')}\n`;
                    text += `👥 Пользователей для рассылки: ${userCount}\n`;
                    text += `⏳ Примерное время рассылки: ${estimatedTime}`;
                } else {
                    text += 'Ничего не выбрано.';
                }

                // Обновление клавиатуры
                let keyboard = new InlineKeyboardBuilder();

                const languageCodes = [
                    'en', 'ru', 'az', 'hy', 'be', 'kz', 'kk', 'ky',
                    'ro', 'tg', 'tk', 'uz', 'uk'
                ];

                // Разбиваем кнопки на ряды по 4
                for (let i = 0; i < languageCodes.length; i += 4) {
                    const rowCodes = languageCodes.slice(i, i + 4);
                    for (const code of rowCodes) {
                        const isSelected = context.scene.state.language_codes.includes(code);
                        keyboard.textButton({
                            text: `${isSelected ? '✅ ' : ''}${code}`,
                            payload: { language_code: code }
                        });
                    }
                    keyboard.row();
                }

                keyboard
                    .textButton({ text: '➡️ Далее', payload: { scene: 'next' } })
                    .textButton({ text: '↩️ Назад', payload: { scene: 'exit' } });

                await telegram.api.editMessageText({
                    chat_id: context.from.id,
                    message_id: context.scene.state.messageId,
                    text,
                    parse_mode: "Markdown",
                    reply_markup: keyboard
                });

                return;
            }

            // Начальное сообщение
            let text = '🌐 *Выберите language_code для рассылки.*\n\n';

            if (context.scene.state.language_codes.length > 0) {
                // Получение количества пользователей и расчет времени
                const userCount = await User.count({
                    where: {
                        language_code: {
                            [Op.in]: context.scene.state.language_codes
                        },
                        alive: true
                    }
                });

                const messagesPerSecond = 25; // Скорость отправки сообщений
                const estimatedTimeSeconds = Math.ceil(userCount / messagesPerSecond);
                const estimatedTime = formatEstimatedTime(estimatedTimeSeconds);

                text += `Выбранные языки: ${context.scene.state.language_codes.join(', ')}\n`;
                text += `👥 Пользователей для рассылки: ${userCount}\n`;
                text += `⏳ Примерное время рассылки: ${estimatedTime}`;
            } else {
                text += 'Ничего не выбрано.';
            }

            // Создание клавиатуры
            let keyboard = new InlineKeyboardBuilder();

            const languageCodes = [
                'en', 'ru', 'az', 'hy', 'be', 'kz', 'kk', 'ky',
                'ro', 'tg', 'tk', 'uz', 'uk'
            ];

            // Разбиваем кнопки на ряды по 4
            for (let i = 0; i < languageCodes.length; i += 4) {
                const rowCodes = languageCodes.slice(i, i + 4);
                for (const code of rowCodes) {
                    const isSelected = context.scene.state.language_codes.includes(code);
                    keyboard.textButton({
                        text: `${isSelected ? '✅ ' : ''}${code}`,
                        payload: { language_code: code }
                    });
                }
                keyboard.row();
            }

            keyboard
                .textButton({ text: '➡️ Далее', payload: { scene: 'next' } })
                .textButton({ text: '↩️ Назад', payload: { scene: 'exit' } });

            let params = {
                parse_mode: "Markdown",
                reply_markup: keyboard
            };

            if (context.scene.step.firstTime) {
                if (context instanceof MessageContext) {
                    context.scene.state.messageId = (await telegram.api.sendMessage({
                        chat_id: context.from.id,
                        text,
                        ...params,
                    })).message_id
                    return
                } else {
                    context.scene.state.messageId = (await context.message.editMessageText(text, params)).id
                    return
                }
            }
        },
        // Остальные шаги остаются без изменений
        async (context) => {
            // Шаг 1: Установка названия рассылки
            // ...
            if (context.is('callback_query') && context.queryPayload.scene === "exit") {
                await Promise.all([
                    context.answerCallbackQuery({
                        text: "😳 Оk возвращаю в админку..."
                    }),
                    execute(context, "admin")
                ])

                return context.scene.leave()
            }

            let text = `📝 *Установите название рассылки.*`;

            let params = {
                parse_mode: "Markdown",
                reply_markup: new InlineKeyboardBuilder()
                    .textButton({
                        text: '↩️ Назад',
                        payload: {
                            scene: 'exit',
                        }
                    })
            }

            if (context.scene.step.firstTime) {
                if (context instanceof MessageContext) {
                    context.scene.state.messageId = (await telegram.api.sendMessage({
                        chat_id: context.from.id,
                        text,
                        ...params,
                    })).message_id
                    return
                } else {
                    context.scene.state.messageId = (await context.message.editMessageText(text, params)).id
                    return
                }
            }

            if (context.text) {
                context.scene.state.name = context.text;

                await Promise.all([
                    context.delete(),
                    telegram.api.deleteMessage({
                        chat_id: context.from.id,
                        message_id: context.scene.state.messageId
                    })
                ]);

                return context.scene.step.next();
            }
        },
        async (context) => {
            // Шаг 2: Отправка поста
            // ...
            if (context.is('callback_query') && context.queryPayload.scene === "back:0") {
                await Promise.all([
                    context.answerCallbackQuery({
                        text: "Назад..."
                    }),
                ])

                return context.scene.step.previous()
            }

            let text = `🗣 *Отправьте пост.*`;

            let params = {
                parse_mode: "Markdown",
                reply_markup: new InlineKeyboardBuilder()
                    .textButton({
                        text: '↩️ Назад',
                        payload: {
                            scene: 'back:0',
                        }
                    })
            }

            if (context.scene.step.firstTime) {
                if (context instanceof MessageContext) {
                    context.scene.state.messageId = (await telegram.api.sendMessage({
                        chat_id: context.from.id,
                        text,
                        ...params,
                    })).message_id
                    return
                } else {
                    context.scene.state.messageId = (await context.message.editMessageText(text, params)).id
                    return
                }
            }

            context.scene.state.copy_message_id = context.id;
            context.scene.state.from_chat_id = context.from.id;

            if (context.hasAttachment()) {
                const attachment = context.attachment

                const type = attachment.attachmentType
                const fileId = attachment instanceof PhotoAttachment
                    ? attachment.bigSize.fileId
                    : (attachment).fileId

                context.scene.state.attachment = `${type}:${fileId}`;
            } else {
                delete context.scene.state.attachment
            }

            if (context.hasText || context.hasCaption) {
                context.scene.state.content = context.text ?? context.caption ?? '';
            }

            if (context.hasEntities() || context.hasCaptionEntities()) {
                const entities = context.captionEntities ? context.captionEntities : context.entities ?? []

                const json = entities.map(entity => entity);
                const stringified = JSON.stringify(json);
                context.scene.state.entities = stringified;
            } else {
                context.scene.state.entities = '[]'
            }

            await telegram.api.deleteMessage({
                chat_id: context.from.id,
                message_id: context.scene.state.messageId
            });

            return context.scene.step.next();
        },
        async (context) => {
            // Шаг 3: Отправка кнопок
            // ...
            if (context.is('callback_query') && context.queryPayload.scene === "back:1") {
                await Promise.all([
                    context.answerCallbackQuery({
                        text: "Назад..."
                    }),
                ])

                return context.scene.step.previous();
            } else if (context.is('callback_query') && context.queryPayload.scene === "skip") {
                await Promise.all([
                    context.answerCallbackQuery({
                        text: "Оk..."
                    }),
                ])

                return context.scene.step.next();
            }

            let text = `🕹 *Отправьте кнопки.*\n\n\`Формат кнопки: <название кнопки> - <ссылка или callback_data>\`\n\`Формат линии кнопок: <кнопка> | <кнопка> | ...\``;

            let params = {
                parse_mode: "Markdown",
                reply_markup: new InlineKeyboardBuilder()
                    .textButton({ text: '▶️ Пропустить', payload: { scene: 'skip', } }).row()
                    .textButton({ text: '↩️ Назад', payload: { scene: 'back:1', } })
            }

            if (context.scene.step.firstTime) {
                if (context instanceof MessageContext) {
                    context.scene.state.messageId = (await telegram.api.sendMessage({
                        chat_id: context.from.id,
                        text,
                        ...params,
                    })).message_id
                    return
                } else {
                    context.scene.state.messageId = (await context.message.editMessageText(text, params)).id
                    return
                }
            }

            if (context.text) {
                const payloadKeyboard = parseKeyboard(context.text);

                context.scene.state.keyboard = JSON.stringify(payloadKeyboard);

                await Promise.all([
                    context.delete(),
                    telegram.api.deleteMessage({
                        chat_id: context.from.id,
                        message_id: context.scene.state.messageId
                    }).catch()
                ]);

                return context.scene.step.next();
            }
        },
        async (context) => {
            // Шаг 4: Установка даты начала рассылки
            // ...
            if (context.is('callback_query') && context.queryPayload.scene === "back:2") {
                await Promise.all([
                    context.answerCallbackQuery({
                        text: "Назад..."
                    }),
                ])

                return context.scene.step.previous();
            } else if (context.is('callback_query') && context.queryPayload.scene === "startNow") {
                await Promise.all([
                    context.answerCallbackQuery({
                        text: "Оk..."
                    }),
                ])

                // Устанавливаем текущую дату и время в Москве и сохраняем в UTC
                let moscowDate = moment.tz('Europe/Moscow');
                context.scene.state.date = moscowDate.clone().tz('UTC').toDate();

                return context.scene.step.next();
            }

            let moscowDate = moment.tz('Europe/Moscow');

            let months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
            let monthNumber = moscowDate.month() + 1;
            let monthName = months[moscowDate.month()];
            let dateNumber = moscowDate.date();

            let hours = moscowDate.hours().toString().padStart(2, '0');
            let minutes = moscowDate.minutes().toString().padStart(2, '0');

            let time = `${hours}:${minutes}`;

            let text = `📅 *Отправьте дату начала рассылки.*\n\n🖊 *Формат:* \`${dateNumber}.${monthNumber}.${moscowDate.year()}-${hours}:${minutes}\`\n\n🌛 *Текущий месяц по счёту:* \`${monthNumber} (${monthName})\`\n🕰 *Время:* \`${time}\`\n📮 *Число:* \`${dateNumber}\``;

            let params = {
                parse_mode: "Markdown",
                reply_markup: new InlineKeyboardBuilder()
                    .textButton({ text: '☑️ Запустить сейчас', payload: { scene: 'startNow', } }).row()
                    .textButton({ text: '↩️ Назад', payload: { scene: 'back:2', } })
            }

            if (context.scene.step.firstTime) {
                if (context instanceof MessageContext) {
                    context.scene.state.messageId = (await telegram.api.sendMessage({
                        chat_id: context.from.id,
                        text,
                        ...params,
                    })).message_id
                    return
                } else {
                    context.scene.state.messageId = (await context.message.editMessageText(text, params)).id;
                    return;
                }
            }

            if (context.text) {
                const [day, month, yearAndTime] = context.text.split('.');
                const [year, time] = yearAndTime.split('-');
                const [hour, minute] = time.split(':');

                // Создаем момент в часовом поясе Москвы
                let moscowDate = moment.tz(`${year}-${month}-${day} ${hour}:${minute}`, 'YYYY-MM-DD HH:mm', 'Europe/Moscow');

                // Конвертируем в UTC
                let savedDate = moscowDate.clone().tz('UTC');

                context.scene.state.date = savedDate.toDate();

                await Promise.all([
                    context.delete(),
                    telegram.api.deleteMessage({
                        chat_id: context.from.id,
                        message_id: context.scene.state.messageId
                    })
                ]);

                return context.scene.step.next();
            }
        },
        async (context) => {
            // Шаг 5: Подтверждение и запуск рассылки
            // ...
            if (context.is('callback_query') && context.queryPayload.scene === "back:3") {
                await Promise.all([
                    context.answerCallbackQuery({
                        text: "Назад..."
                    }),
                    telegram.api.deleteMessage({
                        chat_id: context.from.id,
                        message_id: context.scene.state.previewMessage
                    })
                ])

                return context.scene.step.previous();
            } else if (context.is('callback_query') && context.queryPayload.scene === "stopMailing") {
                await Promise.all([
                    context.answerCallbackQuery({
                        text: "Оk..."
                    }),
                    execute(context, 'admin'),
                    telegram.api.deleteMessage({
                        chat_id: context.from.id,
                        message_id: context.scene.state.previewMessage
                    })
                ]);

                return context.scene.leave();
            } else if (context.is('callback_query') && context.queryPayload.scene === "startMailing") {
                let data = context.scene.state;

                data.from_chat_id = data.from_chat_id
                data.message_id = data.copy_message_id

                let id = randomBytes(5).toString('hex');

                await Promise.all([
                    context.answerCallbackQuery({
                        text: "Отлично! Рассылка запущена.",
                        show_alert: true
                    }),
                    execute(context, 'admin'),
                    telegram.api.deleteMessage({
                        chat_id: context.from.id,
                        message_id: context.scene.state.previewMessage
                    }),
                    Mail.create({
                        id,
                        name: context.scene.state.name,
                        message_id: data.messageId,
                        from_id: data.from_chat_id,
                        data: context.scene.state, // убедитесь, что это объект, а не строка
                        users: [], // массив будет автоматически сериализован
                        allViews: await User.count({
                          where: {
                            alive: true,
                            languageCode: {
                              [Op.in]: context.scene.state.language_codes
                            }
                          }
                        }),
                        registered: new Date(),
                        languageCodes: context.scene.state.language_codes // массив будет автоматически сериализован
                      })
                ]);

                return context.scene.leave();
            }

            let text = `❗️*Подтверждаете запуск рассылки?*`;

            const data = context.scene.state;

            let message = await sendPost(data, context.senderId);

            context.scene.state.previewMessage = message.id

            let params = {
                parse_mode: "Markdown",
                reply_markup: new InlineKeyboardBuilder()
                    .textButton({ text: '☑️ Да', payload: { scene: 'startMailing', } })
                    .textButton({ text: '⛔️ Отмена', payload: { scene: 'stopMailing', } }).row()
                    .textButton({ text: '↩️ Назад', payload: { scene: 'back:3', } })
            }

            if (context.scene.step.firstTime) {
                if (context instanceof MessageContext) {
                    context.scene.state.messageId = (await telegram.api.sendMessage({
                        chat_id: context.from.id,
                        text,
                        ...params,
                    })).message_id
                    return;
                } else {
                    context.scene.state.messageId = (await context.message.send(text, params)).id;
                    return;
                }
            }
        },
    ]);

/*
Функция parseKeyboard остается без изменений.
*/

function parseKeyboard(text) {
    const keyboard = [];

    const lines = text.split('\n');
    for (let line of lines) {
        const buttons = line.split('|');
        const buttonRow = [];
        for (let buttonText of buttons) {
            buttonText = buttonText.trim();
            const [name, data] = buttonText.split(' - ');
            const trimmedName = name.trim();
            const trimmedData = data.trim();

            if (trimmedData.startsWith('http://') || trimmedData.startsWith('https://')) {
                buttonRow.push({
                    text: trimmedName,
                    url: trimmedData
                });
            } else {
                let payloadData;
                try {
                    payloadData = JSON.parse(trimmedData);
                } catch (e) {
                    payloadData = trimmedData;
                }
                buttonRow.push({
                    text: trimmedName,
                    callback_data: typeof payloadData === 'object' ? JSON.stringify(payloadData) : payloadData
                });
            }
        }
        keyboard.push(buttonRow);
    }
    return { inline_keyboard: keyboard };
}

function formatEstimatedTime(seconds) {
    if (seconds < 60) {
        return `${seconds} секунд`;
    } else if (seconds < 3600) {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes} мин ${remainingSeconds} сек`;
    } else {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        return `${hours} ч ${minutes} мин`;
    }
}