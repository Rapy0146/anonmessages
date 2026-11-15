const {
    MessageContext,
    InlineKeyboardBuilder,
    Telegram,
    MediaSource,
    KeyboardBuilder
} = require("puregram");

require('dotenv').config();

const exportCommand = async (context) => {

    let messageParams = {
        parse_mode: "Markdown",
        reply_markup: new InlineKeyboardBuilder()
            .textButton({
                text: '👥 Всех',
                payload: {
                    command: 'export',
                    type: "allUsers"
                }
            })
            .textButton({
                text: '🟢 Живых',
                payload: {
                    command: 'export',
                    type: "alive"
                }
            })
            .row()
            .textButton({
                text: '◀️ Назад',
                payload: {
                    command: 'admin'
                }
            }).row()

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
    execute: exportCommand,
    access: "admin"
};