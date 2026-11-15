const { MessageContext, InlineKeyboardBuilder, Telegram, MediaSource, KeyboardBuilder } = require("puregram");

require('dotenv').config();

const addBotToChat = async (context) => {

    let keyboard = new InlineKeyboardBuilder()
        .urlButton({ text: "👥 Добавить бота в чат", url: `https://t.me/${process.env.BOTNAME}?startgroup=`})
        .row()
        .textButton({ text: "← Назад", payload: { command: 'start' } })

    let messageParams = {
        parse_mode: "HTML",
        reply_markup: keyboard,
        link_preview_options: {
            is_disabled: true
        }
    };

    let text = `👥 <b>Добавь бота в чат!</b>\n\n📄 <b>Получай анонимные вопросы</b> от друзей в вашем общем чате.\n\n⭐️ <b>Оценивай фотки</b>, видео, гифки и войсы в чате со своими друзьями.\n\n⚔️ <b>Устраивай батлы</b> за лучшие мемы, видосы, луки и селфи.`;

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
    execute: addBotToChat,
    access: "user"
};
