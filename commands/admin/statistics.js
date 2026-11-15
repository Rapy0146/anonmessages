const { MessageContext, InlineKeyboardBuilder, Telegram, MediaSource, KeyboardBuilder } = require("puregram");

require('dotenv').config();
const moment = require('moment-timezone');
const { User } = require("../../database/models");

const statisticsCommand = async (context) => {

    let start = Date.now();
  
    const moscowTime = moment().tz('Europe/Moscow');
    const dateNowMoscow = moscowTime.format('YYYY-MM-DD HH:mm:ss');
  
    const todayStartMoscow = moscowTime.clone().startOf('day').format('YYYY-MM-DD HH:mm:ss');
    const todayEndMoscow = moscowTime.clone().endOf('day').format('YYYY-MM-DD HH:mm:ss');
  
    const yesterdayStartMoscow = moscowTime.clone().subtract(1, 'day').startOf('day').format('YYYY-MM-DD HH:mm:ss');
    const yesterdayEndMoscow = moscowTime.clone().subtract(1, 'day').endOf('day').format('YYYY-MM-DD HH:mm:ss');
  
    const weekStartMoscow = moscowTime.clone().startOf('isoWeek').format('YYYY-MM-DD HH:mm:ss');
    const monthStartMoscow = moscowTime.clone().startOf('month').format('YYYY-MM-DD HH:mm:ss');
  
    const lastMonthStartMoscow = moscowTime.clone().subtract(1, 'month').startOf('month').format('YYYY-MM-DD HH:mm:ss');
    const lastMonthEndMoscow = moscowTime.clone().subtract(1, 'month').endOf('month').format('YYYY-MM-DD HH:mm:ss');
    
    let messageParams = {
        parse_mode: "Markdown",
        reply_markup: new InlineKeyboardBuilder()
            .textButton({ text: '♻️ Обновить', payload: { command: 'statistics' } }).row()
            .textButton({ text: '◀️ Назад', payload: { command: 'admin' } }).row()
    }

    const sequelize = User.sequelize;

    console.log(await User.findOne({
        where: { tgId: 6315274498 },
    }))
    // Параллельное выполнение запросов
    const [userStats, paymentStats] = await Promise.all([
        sequelize.query(`
          SELECT
            COUNT(*) AS "totalUsers",
            SUM(CASE WHEN "banDate" > :dateNowMoscow THEN 1 ELSE 0 END) AS "bannedUsers",
            SUM(CASE WHEN "alive" = true THEN 1 ELSE 0 END) AS "alive",
            SUM(CASE WHEN "alive" = false THEN 1 ELSE 0 END) AS "blocked",
  
            SUM(CASE WHEN "registered" >= :todayStartMoscow AND "registered" < :todayEndMoscow THEN 1 ELSE 0 END) AS "registeredToday",
            SUM(CASE WHEN "registered" >= :yesterdayStartMoscow AND "registered" < :yesterdayEndMoscow THEN 1 ELSE 0 END) AS "registeredYesterday",
            SUM(CASE WHEN "registered" >= :weekStartMoscow AND "registered" <= :dateNowMoscow THEN 1 ELSE 0 END) AS "registeredPerWeek",
            SUM(CASE WHEN "registered" >= :monthStartMoscow AND "registered" <= :dateNowMoscow THEN 1 ELSE 0 END) AS "registeredPerMonth",
  
  
            SUM(CASE WHEN "registered" >= :todayStartMoscow AND "registered" < :todayEndMoscow AND 
                ("invitedBy" IS NULL OR "invitedBy" = '' OR "invitedBy" LIKE 'sendQuestion%') THEN 1 ELSE 0 END) AS "registeredTodayNoInvite",
            SUM(CASE WHEN "registered" >= :yesterdayStartMoscow AND "registered" < :yesterdayEndMoscow AND 
                ("invitedBy" IS NULL OR "invitedBy" = '' OR "invitedBy" LIKE 'sendQuestion%') THEN 1 ELSE 0 END) AS "registeredYesterdayNoInvite",
            SUM(CASE WHEN "registered" >= :weekStartMoscow AND "registered" <= :dateNowMoscow AND 
                ("invitedBy" IS NULL OR "invitedBy" = '' OR "invitedBy" LIKE 'sendQuestion%') THEN 1 ELSE 0 END) AS "registeredPerWeekNoInvite",
            SUM(CASE WHEN "registered" >= :monthStartMoscow AND "registered" <= :dateNowMoscow AND 
                ("invitedBy" IS NULL OR "invitedBy" = '' OR "invitedBy" LIKE 'sendQuestion%') THEN 1 ELSE 0 END) AS "registeredPerMonthNoInvite",
  
            SUM(CASE WHEN "blockDate" >= :todayStartMoscow AND "blockDate" < :todayEndMoscow AND "alive" = false THEN 1 ELSE 0 END) AS "blockedToday",
            SUM(CASE WHEN "blockDate" >= :yesterdayStartMoscow AND "blockDate" < :yesterdayEndMoscow AND "alive" = false THEN 1 ELSE 0 END) AS "blockedYesterday",
            SUM(CASE WHEN "blockDate" >= :weekStartMoscow AND "blockDate" <= :dateNowMoscow AND "alive" = false THEN 1 ELSE 0 END) AS "blockedPerWeek",
            SUM(CASE WHEN "blockDate" >= :monthStartMoscow AND "blockDate" <= :dateNowMoscow AND "alive" = false THEN 1 ELSE 0 END) AS "blockedPerMonth",
            SUM(CASE WHEN "lastSeen" >= :todayStartMoscow AND "lastSeen" < :dateNowMoscow THEN 1 ELSE 0 END) AS "onlineDayAgo",
            SUM(CASE WHEN "lastSeen" >= :yesterdayStartMoscow AND "lastSeen" < :yesterdayEndMoscow THEN 1 ELSE 0 END) AS "lastSeenYesterday",
            SUM(CASE WHEN "lastSeen" >= :monthStartMoscow AND "lastSeen" < :dateNowMoscow THEN 1 ELSE 0 END) AS "onlineMonthAgo"
          FROM "users";
        `, {
          
            replacements: {
                dateNowMoscow,
                todayStartMoscow,
                todayEndMoscow,
                yesterdayStartMoscow,
                yesterdayEndMoscow,
                weekStartMoscow,
                monthStartMoscow
            },
            type: sequelize.QueryTypes.SELECT
        }),
  
        sequelize.query(`
          SELECT
            COALESCE(SUM(CASE WHEN "payDate" >= :todayStartMoscow AND "payDate" < :todayEndMoscow AND "status" = 'оплачен' THEN "amount" ELSE 0 END), 0) AS "todayPayments",
            COALESCE(SUM(CASE WHEN "payDate" >= :yesterdayStartMoscow AND "payDate" < :yesterdayEndMoscow AND "status" = 'оплачен' THEN "amount" ELSE 0 END), 0) AS "yesterdayPayments",
            COALESCE(SUM(CASE WHEN "payDate" >= :weekStartMoscow AND "payDate" <= :dateNowMoscow AND "status" = 'оплачен' THEN "amount" ELSE 0 END), 0) AS "PerWeekPayments",
            COALESCE(SUM(CASE WHEN "payDate" >= :monthStartMoscow AND "payDate" <= :dateNowMoscow AND "status" = 'оплачен' THEN "amount" ELSE 0 END), 0) AS "PerMonthPayments",
            COALESCE(SUM(CASE WHEN "payDate" >= :lastMonthStartMoscow AND "payDate" < :lastMonthEndMoscow AND "status" = 'оплачен' THEN "amount" ELSE 0 END), 0) AS "latestMonthPayments",
            COUNT(CASE WHEN "payDate" >= :todayStartMoscow AND "payDate" < :todayEndMoscow AND "status" = 'оплачен' THEN 1 ELSE NULL END) AS "todayPaymentsCount",
            COUNT(CASE WHEN "payDate" >= :yesterdayStartMoscow AND "payDate" < :yesterdayEndMoscow AND "status" = 'оплачен' THEN 1 ELSE NULL END) AS "yesterdayPaymentsCount",
            COUNT(CASE WHEN "payDate" >= :weekStartMoscow AND "payDate" <= :dateNowMoscow AND "status" = 'оплачен' THEN 1 ELSE NULL END) AS "PerWeekPaymentsCount",
            COUNT(CASE WHEN "payDate" >= :monthStartMoscow AND "payDate" <= :dateNowMoscow AND "status" = 'оплачен' THEN 1 ELSE NULL END) AS "PerMonthPaymentsCount",
            COUNT(CASE WHEN "payDate" >= :lastMonthStartMoscow AND "payDate" < :lastMonthEndMoscow AND "status" = 'оплачен' THEN 1 ELSE NULL END) AS "latestMonthPaymentsCount",
            -- Рекуррентные списания
COALESCE(SUM(
  CASE 
    WHEN "payDate" >= :todayStartMoscow 
     AND "payDate" < :todayEndMoscow 
     AND "status" = 'оплачен'
     AND "product" = 'subscription'
    THEN "amount" ELSE 0 
  END
), 0) AS "recurringToday",

COALESCE(SUM(
  CASE 
    WHEN "payDate" >= :weekStartMoscow 
     AND "payDate" <= :dateNowMoscow
     AND "status" = 'оплачен'
     AND "product" = 'subscription'
    THEN "amount" ELSE 0 
  END
), 0) AS "recurringWeek",

COALESCE(SUM(
  CASE 
    WHEN "payDate" >= :monthStartMoscow 
     AND "payDate" <= :dateNowMoscow
     AND "status" = 'оплачен'
     AND "product" = 'subscription'
    THEN "amount" ELSE 0 
  END
), 0) AS "recurringMonth",

COALESCE(SUM(
  CASE 
    WHEN "payDate" >= :lastMonthStartMoscow 
     AND "payDate" <= :lastMonthEndMoscow
     AND "status" = 'оплачен'
     AND "product" = 'subscription'
    THEN "amount" ELSE 0 
  END
), 0) AS "recurringLastMonth"
            FROM "payments";
        `, {
            replacements: {
                dateNowMoscow,
                todayStartMoscow,
                todayEndMoscow,
                yesterdayStartMoscow,
                yesterdayEndMoscow,
                weekStartMoscow,
                monthStartMoscow,
                lastMonthStartMoscow,
                lastMonthEndMoscow
            },
            type: sequelize.QueryTypes.SELECT
        })
    ]);

    const stats = { ...userStats[0], ...paymentStats[0] };
    const recurringToday60 = Math.floor(stats.recurringToday * 0.6);
    const recurringWeek60 = Math.floor(stats.recurringWeek * 0.6);
    const recurringMonth60 = Math.floor(stats.recurringMonth * 0.6);
    const recurringLastMonth60 = Math.floor(stats.recurringLastMonth * 0.6);

    // Добавляем текущее московское время в начало сообщения
    const currentMoscowTime = moscowTime.format('DD.MM.YYYY HH:mm:ss');
    
    let text = `
*Статистика по пользователям* (МСК: ${currentMoscowTime})

*Общее*
• Пользователей: \`${stats.totalUsers}\` чел.
• Забаненных: \`${stats.bannedUsers}\` чел.
• Заблокировавших бота: \`${stats.blocked}\` чел.
• Живых: \`${stats.alive}\` чел.

*Онлайн* 
• За сутки: \`${stats.onlineDayAgo}\` чел.
• За вчера: \`${stats.lastSeenYesterday}\` чел.
• За месяц: \`${stats.onlineMonthAgo}\` чел.

*Регистрации*
• Сегодня: \`${stats.registeredToday}\` чел.
• Вчера: \`${stats.registeredYesterday}\` чел.
• С начала недели: \`${stats.registeredPerWeek}\` чел.
• С начала месяца: \`${stats.registeredPerMonth}\` чел.

*Саморост*
• Сегодня: \`${stats.registeredTodayNoInvite}\` чел.
• Вчера: \`${stats.registeredYesterdayNoInvite}\` чел.
• С начала недели: \`${stats.registeredPerWeekNoInvite}\` чел.
• С начала месяца: \`${stats.registeredPerMonthNoInvite}\` чел.

*Блокировки*
• Сегодня: \`${stats.blockedToday}\` чел.
• Вчера: \`${stats.blockedYesterday}\` чел.
• С начала недели: \`${stats.blockedPerWeek}\` чел.
• С начала месяца: \`${stats.blockedPerMonth}\` чел.

*Донаты*
• Сегодня: \`${Math.floor(stats.todayPayments)}₽\` (${stats.todayPaymentsCount})
• Вчера: \`${Math.floor(stats.yesterdayPayments)}₽\` (${stats.yesterdayPaymentsCount})
• С начала недели: \`${Math.floor(stats.PerWeekPayments)}₽\` (${stats.PerWeekPaymentsCount})
• С начала месяца: \`${Math.floor(stats.PerMonthPayments)}₽\` (${stats.PerMonthPaymentsCount})

• Прошлый месяц: \`${Math.floor(stats.latestMonthPayments)}₽\` (${stats.latestMonthPaymentsCount})

*Рекуррент*
• Сегодня: \`${Math.floor(stats.recurringToday)}₽\` (${recurringToday60}₽)
• Неделя: \`${Math.floor(stats.recurringWeek)}₽\` (${recurringWeek60}₽)
• Месяц: \`${Math.floor(stats.recurringMonth)}₽\` (${recurringMonth60}₽)
• Прошлый месяц: \`${Math.floor(stats.recurringLastMonth)}₽\` (${recurringLastMonth60}₽)
${Date.now() - start}ms
`;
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
    execute: statisticsCommand,
    access: "admin"
};