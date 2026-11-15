const { MessageContext, InlineKeyboardBuilder } = require("puregram");
const { Op } = require("sequelize");
const { User, Payment } = require("../../database/models");
const db = require("../../database/db/db");

const refCommand = async (context, params) => {
    try {
        await context.reply('Обработка данных...');

        const start = Date.now();
        const options = { timeZone: 'Europe/Moscow' };
        const now = new Date(new Date().toLocaleString('en-US', options));
        
        // Date calculations
        const today = new Date(now);
        today.setHours(0, 0, 0, 0);
        
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        
        const startTimeWeek = new Date(today);
        startTimeWeek.setDate(startTimeWeek.getDate() - 7);
        
        const startTimeMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        startTimeMonth.setHours(0, 0, 0, 0);
        
        const latestMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
        latestMonth.setHours(0, 0, 0, 0);

        const linkName = params.linkName;
    

        // Parallel data fetching
        const [
            todayPayments, 
            yesterdayPayments, 
            weekPayments, 
            monthPayments, 
            prevMonthPayments,
            replenishmentAmount,
            registeredToday, 
            registeredYesterday, 
            registeredWeek, 
            registeredMonth, 
            aliveUsers,
            totalUsers,
            totalQuestionSent,
            totalQuestionReceived
        ] = await Promise.all([
            Payment.sum('amount', { 
                where: { 
                    registered: { [Op.between]: [today, now] }, 
                    status: 'оплачен', 
                    invitedBy: linkName 
                } 
            }),
            Payment.sum('amount', { 
                where: { 
                    registered: { [Op.between]: [yesterday, today] }, 
                    status: 'оплачен', 
                    invitedBy: linkName 
                } 
            }),
            Payment.sum('amount', { 
                where: { 
                    registered: { [Op.between]: [startTimeWeek, now] }, 
                    status: 'оплачен', 
                    invitedBy: linkName 
                } 
            }),
            Payment.sum('amount', { 
                where: { 
                    registered: { [Op.between]: [startTimeMonth, now] }, 
                    status: 'оплачен', 
                    invitedBy: linkName 
                } 
            }),
            Payment.sum('amount', { 
                where: { 
                    registered: { [Op.between]: [latestMonth, startTimeMonth] }, 
                    status
                    : 'оплачен', 
                    invitedBy: linkName 
                } 
            }),
            User.sum('replenishmentAmount', { where: { invitedBy: linkName }}),
            User.count({ where: { registered: { [Op.between]: [today, now] }, invitedBy: linkName } }),
            User.count({ where: { registered: { [Op.between]: [yesterday, today] }, invitedBy: linkName } }),
            User.count({ where: { registered: { [Op.between]: [startTimeWeek, now] }, invitedBy: linkName } }),
            User.count({ where: { registered: { [Op.between]: [startTimeMonth, now] }, invitedBy: linkName } }),
            User.count({ where: { alive: true, invitedBy: linkName } }),
            User.count({ where: { invitedBy: linkName } }),

            User.sum('questionSent', { where: { invitedBy: linkName } }),
            User.sum('questionReceived', { where: { invitedBy: linkName } })
        ]);

        const messageParams = {
            parse_mode: "Markdown",
            disable_web_page_preview: true
        };

        const text = `
☑️ *Статистика ссылки:* \`${linkName}\`

🔷 *Регистрации:*
    🔹 *Всего:* \`${totalUsers}\`
    🔹 *Сегодня:* \`${registeredToday}\`
    🔹 *Вчера:* \`${registeredYesterday}\`
    🔹 *С начала недели:* \`${registeredWeek}\`
    🔹 *За месяц:* \`${registeredMonth}\`

🔆 *Живых:* \`${aliveUsers}\`
⛔️ *Остановили:* \`${totalUsers - aliveUsers}\`

📤 *Отправлено бинго:* \`${totalQuestionSent || 0}\`
📥 *Получено бинго:* \`${totalQuestionReceived || 0}\`

*Донаты*
• Сегодня: \`${Math.floor(todayPayments || 0)}₽\`
• Вчера: \`${Math.floor(yesterdayPayments || 0)}₽\`

• С начала недели: \`${Math.floor(weekPayments || 0)}₽\`
• С начала месяца: \`${Math.floor(monthPayments || 0)}₽\`

• Прошлый месяц: \`${Math.floor(prevMonthPayments || 0)}₽\`
• *Общий доход:* \`${replenishmentAmount || 0}₽\`

*Обработано за:* \`${Date.now() - start}ms\`
`;

        if (context instanceof MessageContext) {
            await context.send(text, messageParams);
        } else {
            await context.message.editMessageText(text, messageParams);
        }
    } catch (error) {
        console.error("Ошибка в команде linkStats:", error);
        
        if (context instanceof MessageContext) {
            await context.send("⚠️ Произошла ошибка при обработке статистики");
        } else {
            await context.message.editMessageText("⚠️ Произошла ошибка при обработке статистики");
        }
    }
};

module.exports = {
    execute: refCommand,
    access: "admin"
};