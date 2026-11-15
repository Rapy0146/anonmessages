const { MessageContext, InlineKeyboardBuilder, Telegram, MediaSource, KeyboardBuilder } = require("puregram");

require('dotenv').config();

const adminCommand = async (context) => {

    let messageParams = {
        parse_mode: "Markdown",
        reply_markup: new InlineKeyboardBuilder()
            .textButton({ text: '📊 Статистика', payload: { command: 'statistics' } }).row()
            .textButton({ text: '♻️ Экспорт', payload: { command: 'exportMenu' } }).row()
            .textButton({ text: '📨 Рассылки', payload: { command: 'mailing' } })
    }

    let text = `Админ-Меню`;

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
    execute: adminCommand,
    access: "admin"
};
