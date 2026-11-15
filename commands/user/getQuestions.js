const {
    InlineKeyboard
} = require("puregram");
const {
    MessageContext,
    Telegram,
    MediaSource,
    KeyboardBuilder
} = require("puregram");

require('dotenv').config();

const getQuestions = async (context) => {

    let keyboard = InlineKeyboard.keyboard([
        [
            InlineKeyboard.copyButton({
                text: '🔗 Скопировать ссылку',
                copy: `https://t.me/${process.env.BOTNAME}?start=sendQuestion-${context.from.id}`
            })
        ],
        [
            InlineKeyboard.textButton({
                text: '← Назад',
                payload: {
                    command: 'start'
                }
            })
        ]
    ])

    let messageParams = {
        parse_mode: "HTML",
        reply_markup: keyboard,
        link_preview_options: {
            is_disabled: true
        }
    };

    let text = `✉️ <b>Поставь ссылку в био, выложи ее в свой личный блог, отправь ее друзьям и знакомым.</b>\n\n👉 https://t.me/${process.env.BOTNAME}?start=sendQuestion-${context.from.id}`;

    try {
        if (context instanceof MessageContext) {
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
    execute: getQuestions,
    access: "user"
};