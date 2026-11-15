const { randomBytes } = require('crypto');
const { MessageContext, InlineKeyboardBuilder, Telegram, MediaSource, KeyboardBuilder } = require("puregram");
const { createInvoiceLink } = require('../../services/starsService');
const { Payment } = require('../../database/models');

require('dotenv').config();

let stars = 150;
let amount = 9;
let days = 3;

const buyCommand = async (context, isPremiumMenu) => {
    let orderId = randomBytes(32 / 2).toString('hex')

    let starsLink = await createInvoiceLink(orderId, stars);

    await Payment.create({
        orderId: orderId,
        registered: new Date(), // дата регистрации платежа
        userId: context.from.id, // айди плательщика
        email: "user.email", // почта юзера
        payDate: new Date(0), // дата совершения платежа
        amount: amount, // сумма платежа
        status: "не оплачен", // с татус платежа
        product: "premium", // что купил
        properties: {}, // характеристики
        bot: process.env.BOTNAME,
        recurrentData: {
            days: days
        },
      })

    let messageParams = {
        parse_mode: "HTML",
        reply_markup: new InlineKeyboardBuilder()
            //.urlButton({ text: "🌟 Stars", url: starsLink }).row()
            .webAppButton({ text: "💳 Перейти к оплате", url: `https://oplata.evocloud.su/payment?public=${process.env.PUBLIC_KEY}&amount1=9&amount2=299&order_id=${orderId}&chat_id=${context.from.id}` }).row()
    }

    let text = isPremiumMenu ? `💎 <b>Премиум-статус</b> даёт новые возможности:\n\n💌 Знать, кто отправляет анонимные послания.\n💬 Отвечайте без ограничений.\n🚫 Никакой рекламы.\n\n<i>Управление подписками: </i><i>/unsub</i>` : `💌 <b>Узнайте кто отправил это послание</b> - приобретите Премиум за 9₽ на 1 день 👇`;

    try {
        if (context instanceof MessageContext) {
            await context.send(text, messageParams)
                .catch(e => console.error("Ошибка при отправке сообщения:", e));
        } else {
            await context.message.send(text, messageParams)
                .catch(async e => {
                    console.error("Ошибка при отправке сообщения:", e);

                });
        }
    } catch (error) {
        console.error("Необработанная ошибка:", error);
    }
};

module.exports = {
    execute: buyCommand,
    access: "user"
};
