// index.js
const Sequelize = require('sequelize'); // Убедитесь, что Sequelize импортирован

const { Cron } = require("croner");
const chunk = require('lodash.chunk');
require('dotenv').config();
const {
    Op
} = require('sequelize'); // Не забудьте импортировать Op

const {
    Telegram
} = require('puregram');

const {
    Mail,
    User
} = require('./database/models');
const db = require('./database/db/db');

const Bottleneck = require('bottleneck'); // Убедитесь, что Bottleneck v2.19.5 установлен
const { unixStampLeft, sendPost } = require('./utils/utils');

let isProcessing = false;

const telegram = new Telegram({
    token: process.env.TELEGRAM_BOT_TOKEN,
});

async function main() {
    console.log('Запуск основного процесса.');

    try {
        console.log('Аутентификация базы данных...');
        await db.authenticate();
        console.log('Аутентификация базы данных успешна.');

        new Cron('*/3 * * * * *', async () => {

            if (isProcessing) {
                return;
            }
            isProcessing = true;

            try {
                const mailings = await Mail.findAll({
                    where: {
                        status: 'в очереди'
                    },
                    attributes: {
                        exclude: ['users']
                    },
                });

                if (mailings.length > 0) {
                    for (const mail of mailings) {
                        console.log(mail)
                        console.log(`Обработка рассылки: ${mail.name} (ID: ${mail.id}).`);

                        console.log('Получение активных пользователей...');
                        const users = await User.findAll({
                            where: {
                                alive: true,
                                languageCode: {
                                    [Op.in]: mail.languageCodes
                                }
                            },
                            attributes: ['tgId', 'alive', 'languageCode'],
                        });

                        console.log(`Найдено ${users.length} активных пользователей.`);

                        const scheduledDate = new Date(mail.data.date);
                        console.log(`Запланированная дата рассылки: ${scheduledDate}. Текущая дата: ${new Date()}.`);

                        if (Date.now() > scheduledDate.getTime()) {
                            mail.status = 'рассылает';
                            console.log(`Рассылка "${mail.name}" началась.`);

                            await Promise.all([
                                Mail.update({
                                    status: 'рассылает'
                                }, {
                                    where: {
                                        id: mail.id
                                    }
                                }),
                                telegram.api
                                .sendMessage({
                                    chat_id: 460551433,
                                    text: 'Рассылка запущена!',
                                })
                                .then(() => {
                                    console.log('Уведомление в Telegram отправлено о запуске рассылки.');
                                })
                                .catch((e) => {
                                    console.error('Ошибка при отправке уведомления в Telegram:', e);
                                }),
                            ]);

                            console.log(`Начинается обработка пользователей для рассылки ID: ${mail.id}.`);
                            await processUsers(mail.id, users, mail.data);
                            console.log(`Завершена обработка пользователей для рассылки ID: ${mail.id}.`);
                        } else {
                            console.log(`Текущая дата еще не достигла запланированной даты рассылки для "${mail.name}".`);
                        }
                    }
                } else {
                    //console.log('Нет рассылок в очереди для обработки.');
                }
            } catch (error) {
                console.error('Ошибка при обработке рассылок:', error);
            } finally {
                isProcessing = false;
                // console.log('Завершена обработка рассылок.');
            }
        });

        console.log('Cron задача настроена на выполнение каждые 3 секунд.');
    } catch (error) {
        console.error('Ошибка аутентификации базы данных:', error);
    }
}

main();

// Настройка двух Bottleneck лимитеров

// Лимитер для sendPost
const sendPostLimiter = new Bottleneck({
    reservoir: 25, // Максимальное количество запросов в интервале
    reservoirRefreshAmount: 30,
    reservoirRefreshInterval: 1000, // Интервал обновления в миллисекундах (1 секунда)
    maxConcurrent: 5, // Максимальное количество одновременных запросов
});

// Лимитер для copyMessage
const copyMessageLimiter = new Bottleneck({
    reservoir: 25, // Максимальное количество запросов в интервале
    reservoirRefreshAmount: 30,
    reservoirRefreshInterval: 1000, // Интервал обновления в миллисекундах (1 секунда)
    maxConcurrent: 5, // Максимальное количество одновременных запросов
});

// Обработчик ошибок для лимитеров
function setupRetryHandler(limiter, limiterName) {
    limiter.on('failed', async (error, jobInfo) => {
        const {
            retryCount
        } = jobInfo;
        // Максимальное количество повторных попыток
        const MAX_RETRIES = 5;

        // Проверяем, является ли ошибка "Too Many Requests"
        const message = error.message || '';
        const match = message.match(/retry after (\d+)/i);
        if (match) {
            const retryAfterSeconds = parseInt(match[1], 10);
            if (!isNaN(retryAfterSeconds)) {
                if (retryCount < MAX_RETRIES) {
                    console.log(`[${limiterName}] Получена ошибка "Too Many Requests". Повторная попытка через ${retryAfterSeconds} секунд. Попытка №${retryCount + 1}/${MAX_RETRIES}.`);
                    return retryAfterSeconds * 1000; // Возвращаем время ожидания в миллисекундах
                } else {
                    console.error(`[${limiterName}] Превышено максимальное количество попыток (${MAX_RETRIES}). Задача будет отброшена.`);
                    return null; // Отбрасываем задачу после достижения максимальных попыток
                }
            }
        }

        // Для других ошибок не выполняем повторную попытку
        return null;
    });
}

// Настраиваем обработчики для обоих лимитеров
setupRetryHandler(sendPostLimiter, 'sendPostLimiter');
setupRetryHandler(copyMessageLimiter, 'copyMessageLimiter');

// Функция обработки пользователей
async function processUsers(mailId, users, data) {
    console.log(`Начало обработки пользователей для рассылки ID: ${mailId}. Всего пользователей: ${users.length}.`);

    const chunkSize = 200; // Размер чанка
    const userChunks = chunk(users, chunkSize); // Используем lodash.chunk

    let successCountTotal = 0;
    let errorCountTotal = 0;
    let blockedUsersTotal = [];

    for (const [chunkIndex, currentChunk] of userChunks.entries()) {
        // console.log(`Обработка чанка ${chunkIndex + 1} из ${userChunks.length}. Пользователей в чанке: ${currentChunk.length}.`);

        let successCount = 0;
        let errorCount = 0;
        let blockedUsers = [];

        const startTime = Date.now();

        // Разбиваем текущий чанк на пары по 2 пользователя
        const userPairs = [];
        for (let i = 0; i < currentChunk.length; i += 2) {
            const user1 = currentChunk[i];
            const user2 = currentChunk[i + 1];
            userPairs.push([user1, user2]);
        }

        // Обрабатываем каждую пару
        const sendPromises = userPairs.map(async ([user1, user2]) => {
            const promises = [];

            // Отправка через sendPost для первого пользователя
            if (user1) {
                const sendPostPromise = sendPostLimiter.schedule(() => sendPost(data, user1.tgId))
                    .then(() => {
                        successCount++;
                    })
                    .catch((error) => {
                        errorCount++;
                        // Проверяем, является ли ошибка "Forbidden: bot was blocked by the user"
                        if (isForbiddenError(error)) {
                            blockedUsers.push(user1.tgId);
                            console.error(`Пользователь ${user1.tgId} заблокировал бота:`, error.message);
                        } else {
                            console.error(`Ошибка при sendPost для пользователя ${user1.tgId}:`, error.message);
                        }
                    });
                promises.push(sendPostPromise);
            }

            // Отправка через copyMessage для второго пользователя
            if (user2) {
                const copyMessagePromise = copyMessageLimiter.schedule(() => telegram.api.copyMessage({
                        chat_id: user2.tgId,
                        from_chat_id: data.from_chat_id,
                        message_id: data.message_id,
                        reply_markup: data.keyboard ? JSON.parse(data.keyboard) : undefined,
                    }))
                    .then(() => {
                        successCount++;
                    })
                    .catch((error) => {
                        errorCount++;
                        // Проверяем, является ли ошибка "Forbidden: bot was blocked by the user"
                        if (isForbiddenError(error)) {
                            blockedUsers.push(user2.tgId);
                            console.error(`Пользователь ${user2.tgId} заблокировал бота:`, error.message);
                        } else {
                            console.error(`Ошибка при copyMessage для пользователя ${user2.tgId}:`, error.message);
                        }
                    });
                promises.push(copyMessagePromise);
            }

            // Ждём выполнения обеих операций для пары
            await Promise.all(promises);
        });

        // Ждём выполнения всех пар в текущем чанке
        await Promise.all(sendPromises);

        successCountTotal += successCount;
        errorCountTotal += errorCount;
        blockedUsersTotal.push(...blockedUsers);

        // console.log(`Достигнуто ${(chunkIndex + 1) * chunkSize} отправок. Ожидание завершения текущих задач лимитеров...`);

        // Проверяем состояние рассылки
        //  console.log('Получение актуальной информации о рассылке из базы данных...');
        const mail = await Mail.findOne({
            where: {
                id: mailId
            },
            attributes: {
                exclude: ['users']
            },
        });

        if (mail.status === 'на паузе') {
            console.log(`Рассылка ID: ${mailId} поставлена на паузу. Прерывание обработки.`);
            break; // Прерываем обработку при паузе рассылки
        }

        const timeElapsed = (Date.now() - startTime) / 1000; // в секундах
        const frequency = successCount / timeElapsed; // пользователей в секунду
        const remainingUsers = users.length - (successCountTotal + errorCountTotal);
        const estimatedTimeLeft = remainingUsers > 0 ? (remainingUsers / frequency) * 1000 : 0; // в миллисекундах

        console.log(`------- ${new Date().toLocaleString("ru")} --------`)
        console.log(`Время, прошедшее с начала текущего интервала: ${timeElapsed.toFixed(2)} секунд.`);
        console.log(`Частота отправки: ${frequency.toFixed(2)} пользователей в секунду.`);
        console.log(`Осталось пользователей для отправки: ${remainingUsers}.`);
        console.log(`Предполагаемое время до завершения: ${unixStampLeft(estimatedTimeLeft)}.`);
        console.log(`---------------`)

        // Обновление счётчиков в базе данных
        mail.success += successCount;
        mail.error += errorCount;

        mail.timeElapsed = Math.floor(timeElapsed);
        mail.frequency = Math.floor(frequency);
        mail.timeLeft = unixStampLeft(estimatedTimeLeft);

        await Promise.all([
            // Обновляем статус пользователей только если они были добавлены в blockedUsers
            blockedUsers.length > 0 ?
            User.update({
                alive: false,
                blockDate: new Date()
            }, {
                where: {
                    tgId: blockedUsers
                }
            })
            .then(() => {
                console.log(`Пользователи, заблокировавшие бота: ${blockedUsers.join(', ')}.`);
            })
            .catch((e) => {
                console.error('Ошибка при обновлении пользователей:', e);
            }) :
            Promise.resolve(),

            Mail.update({
                success: mail.success,
                error: mail.error,
                timeElapsed: mail.timeElapsed,
                frequency: mail.frequency,
                timeLeft: mail.timeLeft,
            }, {
                where: {
                    id: mailId
                }
            })
            .then(() => {
                //console.log(`Информация о рассылке ID: ${mailId} обновлена в базе данных.`);
            })
            .catch((e) => {
                console.error('Ошибка при обновлении рассылки:', e);
            }),
        ]);

        // Сброс переменных после обновления
        blockedUsers = [];
        successCount = 0;
        errorCount = 0;

        //console.log('Переменные сброшены. Продолжаем обработку.');
    }

    const updateData = {
       // success: Sequelize.literal(`success + ${successCountTotal}`),
       // error: Sequelize.literal(`error + ${errorCountTotal}`),
    };

    // Проверка, нужно ли установить статус "завершена"
    if (successCountTotal + errorCountTotal >= users.length) {
        updateData.status = 'завершена';
    }

    await Mail.update(updateData, {
        where: {
            id: mailId
        }
    });

    //console.log(`Завершена обработка пользователей для рассылки ID: ${mailId}. Успешно отправлено: ${finalMail.success}, Ошибок: ${finalMail.error}.`);
}

// Функция для проверки, является ли ошибка "Forbidden: bot was blocked by the user"
function isForbiddenError(error) {
    const message = error.message || '';
    return /Forbidden: bot was blocked by the user/i.test(message);
}