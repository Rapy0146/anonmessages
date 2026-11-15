const fastify = require('fastify')({
    logger: false
});
const {
    Payment,
    User,
    Token
} = require('../database/models');
const {
    randomBytes
} = require('crypto');
require('dotenv').config();
const {
    Telegram
} = require('puregram');
const {
    getUser,
    cacheUser
} = require('../services/userService');
const {
    addDateDays
} = require('../utils/utils');

const telegram = Telegram.fromToken(process.env.TELEGRAM_BOT_TOKEN);

fastify.register(require('@fastify/formbody'));

fastify.addHook('onRequest', (request, reply, done) => {
    console.log(`[${new Date().toISOString()}] Incoming ${request.method} request to ${request.url}`);
    console.log('Headers:', request.headers);
    console.log('Body:', request.query);
    done();
});

fastify.get('/payment-success', async (req, reply) => {

    await reply.send({
        code: 0
    });

    console.log('Body:', req.query);
    try {
        const {
            AccountId,
            Amount,
            TotalFee,
            PaymentMethod,
            Status,
            DateTime,
            Token: paymentToken,
            Email,
            Description
        } = req.query;

        if (!AccountId || !Amount || !Status) {
            console.error('Missing required fields:', {
                AccountId,
                Amount,
                Status
            });
            return;
        }

        const accountParts = AccountId.split('_');
        if (accountParts.length < 2) {
            console.error('Invalid AccountId format:', AccountId);
            return reply.code(400).send({
                code: 2,
                message: 'Invalid AccountId format'
            });
        }

        const [telegramId, paymentOrderId] = accountParts;
        console.log(`Processing payment for user ${telegramId}, order: ${paymentOrderId}`);

        let payment = await Payment.findOne({
            where: {
                orderId: paymentOrderId
            }
        });

        if (payment) {
            if (payment.status !== "оплачен") {
                payment.payDate = new Date();
                payment.status = "оплачен"; // TODO: change to "paid"                   
                payment.amount = Amount;
                payment.properties = {
                    TotalFee,
                    PaymentMethod,
                    Status,
                    DateTime
                };

                await Payment.update(payment, {
                    where: {
                        orderId: paymentOrderId
                    }
                });

                console.log(`Updated existing payment: ${paymentOrderId}`);
            }

            const user = await getUser(telegramId);

            if (user) {
                user.subscription = addDateDays(
                    1,
                    new Date(user.subscription) > new Date() ?
                    new Date(user.subscription) :
                    new Date()
                );

                user.paymentCount = (user.paymentCount || 0) + 1;
                user.paymentSum = (user.paymentSum || 0) + parseInt(Amount, 10);

                await User.update(user, {
                    where: {
                        tgId: telegramId
                    }
                });
                await cacheUser(user);
            }
        } else {
            await Payment.create({
                orderId: paymentOrderId,
                registered: new Date(),
                userId: telegramId,
                email: Email,
                payDate: new Date(),
                amount: parseInt(Amount, 10),
                status: 'оплачен',
                product: "premium",
                properties: {
                    TotalFee: parseInt(TotalFee, 10),
                    PaymentMethod,
                    Status,
                    DateTime
                },
                bot: process.env.BOTNAME,
            }).catch(e => {
                console.error('Payment creation error:', e);
            });

            try {
                await telegram.api.sendMessage({
                    text: `✅ Платеж успешно обработан!\nСумма: ${Amount} руб.`,
                    parse_mode: 'HTML',
                    chat_id: telegramId,
                });
            } catch (e) {
                console.error('Telegram notification error:', e);
            }

            const user = await getUser(telegramId);
            if (user) {
                user.subscription = addDateDays(
                    1,
                    new Date(user.subscription) > new Date() ?
                    new Date(user.subscription) :
                    new Date()
                );

                user.paymentCount = (user.paymentCount || 0) + 1;
                user.paymentSum = (user.paymentSum || 0) + parseInt(Amount, 10);

                await User.update(user, {
                    where: {
                        tgId: telegramId
                    }
                });
                await cacheUser(user);
            }

            console.log(`Created new payment: ${paymentOrderId}`);
        }

        if (paymentToken) {
            let token = await Token.findOne({
                where: {
                    token: paymentToken
                }
            });

            let currentDate = new Date();

            currentDate.setMinutes(currentDate.getMinutes() + 2);
            if (!token) {
                token = await Token.create({
                    tgId: telegramId,
                    token: paymentToken,
                    amount: Math.round(parseFloat(Amount)),
                    accountId: AccountId,
                    email: Email,
                    description: Description || 'Премиум доступ',
                    invoiceId: paymentOrderId,
                    nextPayment: addDateDays(3, new Date()),
                    successPayments: 1,
                    errorPayments: 0,
                    totalSum: Math.round(parseFloat(Amount)),
                    totalFee: Math.round(parseFloat(TotalFee)),
                    active: true,
                    registration: new Date()
                });
                console.log(`Created new token: ${paymentToken}`);
            }
        }

        reply.code(200).send({
            code: 0,
            message: 'OK'
        });

    } catch (e) {
        console.error('Payment processing error:', e);
        reply.code(500).send({
            code: 3,
            message: 'Internal server error'
        });
    }
});

const start = async () => {
    try {
        await fastify.listen({
            port: 1909,
            host: '0.0.0.0'
        });
        console.log(`Server listening on ${fastify.server.address().port}`);
    } catch (err) {
        console.error('Server start error:', err);
        process.exit(1);
    }
};

start();