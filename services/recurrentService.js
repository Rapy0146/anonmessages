const axios = require('axios');

require("dotenv").config();
const base64 = Buffer.from(`${process.env.PUBLIC_KEY}:${process.env.SECRET_KEY}`).toString('base64');

// Константы для кодов ошибок CloudPayments
const ERROR_CODES = {
    INSUFFICIENT_FUNDS: 5051,
    INVALID_TOKEN: 5030,
    CARD_EXPIRED: 5031,
    RESTRICTED_CARD: 5034,
    INCORRECT_CVV: 5043,
    LIMIT_EXCEEDED: 5046,
    CARD_BLOCKED: 5204
};



async function updateRecurrentPayment(accountId, amount = 10) {
    console.log(`Изменение рекуррентного платежа для accountId: ${accountId}, сумма: ${amount}`);

    try {
        const response = await axios.post('https://api.cloudpayments.ru/subscriptions/update', {
            Id: '<SUBSCRIPTION_ID>', // TODO: pass as parameter
            Amount: amount,
            StartDate: '2025-06-15T08:00:00+03:00',
            Period: 1,
            Interval: "Day",
            Description: 'Премиум доступ обновлён',
            CustomerReceipt: {
                Items: [{
                    label: 'Премиум подписка (неделя)',
                    price: amount,
                    quantity: 1,
                    amount: amount,
                    method: 0,
                    object: 0
                }],
                taxationSystem: 1,
                amounts: {
                    electronic: amount
                },
                email: 'user@example.com' // TODO: pass customer email
            }
        }, {
            headers: {
                Authorization: `Basic ${base64}`
            }
        });

        console.log('Платёж успешно отправлен. Ответ:', response.data);
    } catch (error) {
        console.error('Ошибка при отправке рекуррентного платежа:', error.response?.data || error.message);
    }
}


async function chargePayment(token, amount, accountId, invoiceId, email) {
    console.log(`Разовое списание для accountId: ${accountId}, сумма: ${amount}, invoiceId: ${invoiceId}`);

    try {
        const response = await axios.post('https://api.cloudpayments.ru/payments/tokens/charge', {
            Token: token,
            Amount: amount,
            Currency: 'RUB',
            AccountId: accountId,
            Description: 'Разовое списание',
            Email: email,
            InvoiceId: invoiceId,
            JsonData: {
                cloudPayments: {
                    customerReceipt: {
                        Items: [{
                            label: 'Премиум доступ',
                            price: amount,
                            quantity: 1,
                            amount: amount,
                            method: 0,
                            object: 0
                        }],
                        taxationSystem: 1,
                        amounts: {
                            electronic: amount
                        },
                        email: email
                    }
                }
            }
        }, {
            headers: {
                Authorization: `Basic ${base64}`
            }
        });

        const data = response.data;

        console.log(data);
        if (data?.Success) {
            console.log('Разовое списание успешно выполнено.');
            return {
                success: true,
                fee: data?.Model?.Fee || 0
            };
        } else {
            let reasonCode = null;
            let reason = null;
            let cardHolderMessage = null;

            if (data?.Model) {
                reasonCode = data.Model.ReasonCode;
                reason = data.Model.Reason;
                cardHolderMessage = data.Model.CardHolderMessage;
            }

            const errorMessage = getErrorMessage(reasonCode, reason, cardHolderMessage) || data?.Message || 'Unknown error';
            const retryRecommendation = shouldRetryPayment(reasonCode, reason);
            
            console.warn(`Списание отклонено: ${errorMessage}${reasonCode ? ` (код: ${reasonCode})` : ''}`);
            return {
                success: false,
                error: errorMessage,
                reasonCode: reasonCode,
                reason: reason,
                cardHolderMessage: cardHolderMessage,
                retryRecommendation: retryRecommendation
            };
        }
    } catch (error) {
        const reasonCode = error.response?.data?.Model?.ReasonCode;
        const reason = error.response?.data?.Model?.Reason;
        const cardHolderMessage = error.response?.data?.Model?.CardHolderMessage;
        
        const errorMessage = getErrorMessage(reasonCode, reason, cardHolderMessage) || 
                            error.response?.data?.Message || 
                            error.message;
        const retryRecommendation = shouldRetryPayment(reasonCode, reason);
        
        console.error(`Ошибка при разовом списании: ${errorMessage}${reasonCode ? ` (код: ${reasonCode})` : ''}`);
        return {
            success: false,
            error: errorMessage,
            reasonCode: reasonCode,
            reason: reason,
            cardHolderMessage: cardHolderMessage,
            retryRecommendation: retryRecommendation
        };
    }
}

function getErrorMessage(reasonCode, reason, cardHolderMessage) {
    if (cardHolderMessage) {
        return cardHolderMessage;
    }

    switch (reasonCode) {
        case ERROR_CODES.INSUFFICIENT_FUNDS:
            return 'Недостаточно средств на карте';
        case ERROR_CODES.INVALID_TOKEN:
            return 'Недействительный токен карты';
        case ERROR_CODES.CARD_EXPIRED:
            return 'Срок действия карты истек';
        case ERROR_CODES.RESTRICTED_CARD:
            return 'Карта заблокирована банком';
        case ERROR_CODES.INCORRECT_CVV:
            return 'Неверный CVV код';
        case ERROR_CODES.LIMIT_EXCEEDED:
            return 'Превышен лимит по карте';
        case ERROR_CODES.CARD_BLOCKED:
            return 'Карта заблокирована';
        default:
            return reason || 'Неизвестная ошибка';
    }
}

function shouldRetryPayment(reasonCode, reason) {
    const nonRetryableErrors = [
        ERROR_CODES.INVALID_TOKEN,    // Недействительный токен
        ERROR_CODES.CARD_EXPIRED,     // Карта просрочена
        ERROR_CODES.RESTRICTED_CARD,  // Карта заблокирована
        ERROR_CODES.INCORRECT_CVV,    // Неверный CVV
        ERROR_CODES.CARD_BLOCKED      // Карта заблокирована
    ];

    if (reasonCode === ERROR_CODES.INSUFFICIENT_FUNDS) {
        return 'retry_with_lower_amount';
    }

    if (reasonCode === ERROR_CODES.LIMIT_EXCEEDED) {
        return 'retry_later';
    }

    if (nonRetryableErrors.includes(reasonCode)) {
        return 'do_not_retry';
    }

    return 'can_retry';
}

/*

// example

const token = 'tk_XXXXXXXXXXXXXXXXXXXXXXXXXXXXX';
const amount = 10;
const accountId = '<ACCOUNT_ID>';
const invoiceId = '<INVOICE_ID>';
const email = "user@example.com";

chargePayment(token, amount, accountId, invoiceId, email);
*/

module.exports = {
    chargePayment,
    updateRecurrentPayment,
    getErrorMessage,
    shouldRetryPayment,
    ERROR_CODES
};