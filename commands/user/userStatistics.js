const { MessageContext, InlineKeyboardBuilder, Telegram, MediaSource, KeyboardBuilder } = require("puregram");
const { getUser } = require("../../services/userService");

require('dotenv').config();

const userStatistics = async (context) => {

    let user = await getUser(context.from.id).catch(error => console.log(error));

    let keyboard = new InlineKeyboardBuilder()
        .urlButton({ text: "📩 Поделиться ссылкой", url: `https://telegram.me/share/url?url=https://t.me/${process.env.BOTNAME}?start=sendQuestion-${context.from.id}`})
        .row()
        .textButton({ text: "← Назад", payload: { command: 'start' } })

    let messageParams = {
        parse_mode: "HTML",
        reply_markup: keyboard,
        link_preview_options: {
            is_disabled: true
        }
    };

    let text = `<b>Статистика</b>\n\n❓ <b>Получено вопросов:</b> ${user.questionReceived}\n✉️ <b>Отправлено вопросов:</b> ${user.questionSent}\n\nhttps://t.me/${process.env.BOTNAME}?start=sendQuestion-${context.from.id}\n\n☝️ Поделись ссылкой в соцсетях, чтобы получать больше вопросов`;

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
    execute: userStatistics,
    access: "user"
};
