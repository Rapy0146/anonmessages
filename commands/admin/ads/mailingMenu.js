const { MessageContext, InlineKeyboardBuilder } = require("puregram");
const { Mail } = require("../../../database/models");
const { sendPost } = require("../../../utils/utils");

const mailingMenuCommand = async (context, params) => {

    const messageParams = {
        parse_mode: "Markdown",
        reply_markup: await mailDetailsKeyboard(params.id)
    };

    try {
        const mail = await Mail.findOne({ 
            where: { id: params.id }, 
            attributes: { exclude: ['users'] } 
        });

        const data = mail.data;
        const message = await sendPost(data, context.senderId);

        context.session.previewMessageId = message.id;

        const text =
`📶 Статистика рассылки: \`${mail.name}\`

💭 *Статус:* \`${mail.status}\`
👁 *Отправлено:* \`${mail.success}/${mail.allViews}\`
📉 *Ошибок:* \`${mail.error}\`

🌏 *Языки:* ${mail.languageCodes}

🚀 *Скорость:* \`~${mail.frequency}/в сек\`
🕰 *Осталось:* \`~${mail.timeLeft}\`

🗓 *Дата создания:* \`${mail.registered.toLocaleString('ru')}\`
`;

        if (context instanceof MessageContext) {
            await context.send(text, messageParams)
                .catch(e => console.error("Ошибка при отправке сообщения:", e));
        } else {
            await context.message.send(text, messageParams)
                .catch(se => console.error("Ошибка при повторной отправке сообщения:", se));
        }
    } catch (error) {
        console.error("Ошибка в меню управления рассылкой: ", error);
    }
};

async function mailDetailsKeyboard(mailId) {
    const mail = await Mail.findOne({ 
        where: { id: mailId }, 
        attributes: ['status', 'id'] 
    });

    return new InlineKeyboardBuilder()
        .textButton({ 
            text: mail.status == 'на паузе' ? 'запустить' : 'на паузу', 
            payload: { command: 'mailStatus', id: mail.id } 
        })
        .textButton({ 
            text: `🗑 Удалить`, 
            payload: { command: 'deleteMail', id: mail.id } 
        }).row()
        .textButton({ 
            text: '↩️ Назад', 
            payload: { command: 'mailing' } 
        });
}

module.exports = {
    execute: mailingMenuCommand,
    access: "admin"
};