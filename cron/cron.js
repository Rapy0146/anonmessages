
const { Cron } = require("croner");
const { Op } = require('sequelize');
const { Token } = require('../database/models');

const { chargePayment } = require("./../services/recurrentService");
const { addDateDays } = require('../utils/utils');

let isCronRunning = false;

async function checkAndChargeTokens() {

    const tokensToCharge = await Token.findAll({
        where: {
            nextPayment: {
                [Op.lt]: new Date() 
            },
            active: true
        }
    });

  //  console.log(tokensToCharge);
    if(tokensToCharge === null || !tokensToCharge) return;

    for (const tokenEntry of tokensToCharge) {
        const { token, amount, accountId, invoiceId, email } = tokenEntry;

        console.log(`Попытка списания с ${accountId}`);

        const chargeResult = await chargePayment(token, 299, accountId, invoiceId, email);

        if (chargeResult.success) {
            await Token.update({
                nextPayment: addDateDays(3, new Date()),
                successPayments: tokenEntry.successPayments + 1,
                totalAmount: tokenEntry.totalAmount + amount,
                totalFee: tokenEntry.totalFee + (chargeResult.fee || 0),
            }, {
                where: { id: tokenEntry.id }
            });

            console.log(`Списано успешно: ${amount}₽`);
            continue;
        }

        const retryAmount = 99;
        const retryInvoiceId = invoiceId + '-retry';

        const retryResult = await chargePayment(token, retryAmount, accountId, retryInvoiceId, email);

        if (retryResult.success) {
            await Token.update({
                nextPayment: addDateDays(1, new Date()),
                successPayments: tokenEntry.successPayments + 1,
                totalAmount: tokenEntry.totalAmount + retryAmount,
                totalFee: tokenEntry.totalFee + (retryResult.fee || 0),
            }, {
                where: { id: tokenEntry.id }
            });

            console.log(`✅ Списано успешно (вторая попытка): 99₽`);
            continue;
        }

        await Token.update({
            nextPayment: addDateDays(1, new Date()),
            errorPayments: tokenEntry.errorPayments + 1,
        }, {
            where: { id: tokenEntry.id }
        });

        console.warn(`❌ Списание не удалось. Переносим nextPayment на 3 дней.`);
    }
}

const job = new Cron('*/1 * * * *', async () => {
    if(!isCronRunning) {
        isCronRunning = true;
        
        try {
           // console.log('🔄 Проверка токенов для списания…');
            await checkAndChargeTokens();
        } catch (err) {
            console.error('Ошибка при выполнении checkAndChargeTokens:', err.message || err);
        }
        
        isCronRunning = false;
    }
});
