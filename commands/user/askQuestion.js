const { MessageContext, InlineKeyboardBuilder, Telegram, MediaSource, KeyboardBuilder } = require("puregram");
const { getUser } = require("../../services/userService");

const {
    InlineKeyboard
} = require("puregram");

require('dotenv').config();

const telegram = Telegram.fromToken(process.env.TELEGRAM_BOT_TOKEN);
const askQuestion = async (context) => {

    let keyboard = new KeyboardBuilder()
        .requestUsersButton("🔎 Выбрать пользователя", {
            request_id: context.from.id,
            user_is_bot: false
        })
        .textButton("← Назад")
        .resize()

    let messageParams = {
        parse_mode: "HTML",
        reply_markup: keyboard,
        link_preview_options: {
            is_disabled: true
        }
    };

    let text = `😲 <b>Задай вопрос абсолютно любому пользователю, даже если его нет в боте</b>\n\n🤳 <b>Выбери</b> пользователя с помощью кнопки рядом с твоей клавиатурой или пришли любое сообщение от этого пользователя`;

    try {
        if (context instanceof MessageContext) {
            await context.send(text, messageParams)
                .catch(e => console.error("Ошибка при отправке сообщения:", e));
        } else {
            await telegram.api.sendMessage({
                text,
                ...messageParams,
                chat_id: context.from.id
            })
        }
    } catch (error) {
        console.error("Необработанная ошибка:", error);
    }
};

module.exports = {
    execute: askQuestion,
    access: "user"
};
