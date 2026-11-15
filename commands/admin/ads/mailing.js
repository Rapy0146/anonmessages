const { MessageContext } = require("puregram");
const { mailingKeyboard } = require("../../../services/KeyboardService");

const mailingCommand = async (context) => {
    const messageParams = {
        parse_mode: "Markdown",
        reply_markup: await mailingKeyboard()
    };

    const text = `📨 *Рассылка.*`;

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
                    
                    await context.send(text, messageParams)
                        .catch(se => console.error("Ошибка при повторной отправке сообщения:", se));
                });
        }
    } catch (error) {
        console.error("Необработанная ошибка в команде рассылки:", error);
    }
};

module.exports = {
    execute: mailingCommand,
    access: "admin"
};