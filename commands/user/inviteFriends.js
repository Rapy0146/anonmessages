const { MessageContext, InlineKeyboardBuilder, Telegram, MediaSource, KeyboardBuilder } = require("puregram");

require('dotenv').config();

const inviteFriends = async (context) => {

    let keyboard = new InlineKeyboardBuilder()
        .urlButton({ text: "📩 Поделиться ссылкой", url: `https://telegram.me/share/url?url=https://t.me/${process.env.BOTNAME}?start=inviteFriends`})
        .row()
        .textButton({ text: "← Назад", payload: { command: 'start' } })

    let messageParams = {
        parse_mode: "HTML",
        reply_markup: keyboard,
        link_preview_options: {
            is_disabled: true
        }
    };

    let text = `Пригласи друга и получи 7 дней премиума! 💎\n\nТвоя ссылка 👇\nhttps://t.me/${process.env.BOTNAME}?start=sendQuestion-${context.from.id}\n\n🌏 Отправь ее друзьям или размести в своих соцсетях!`;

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
    execute: inviteFriends,
    access: "user"
};
