const { MessageContext, MediaSource, InlineKeyboardBuilder, Telegram } = require('puregram');
const ExcelJS = require('exceljs');
const tmp = require('tmp');
const fs = require('fs');

const { User } = require('../database/models');

require("dotenv").config();

const telegram = new Telegram({
    token: process.env.TELEGRAM_BOT_TOKEN,
});

async function getUsersList(context, params) {
    try {
        // Создаём временный файл для записи
        const tmpFile = tmp.fileSync({ postfix: '.xlsx' });
        const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({ filename: tmpFile.name });
        const worksheet = workbook.addWorksheet('Пользователи');

        worksheet.columns = [
            { header: 'ID Пользователя', key: 'user_id', width: 20 },
        ];

        worksheet.getRow(1).font = { bold: true };

        const limit = 10000; // Уменьшаем лимит для оптимизации
        let offset = 0;
        let hasMore = true;

        while (hasMore) {
            const users = await User.findAll({
                attributes: ['tgId'],
                offset,
                limit,
                raw: true
            });

            if (users.length === 0) {
                hasMore = false;
                break;
            }

            users.forEach(user => {
                worksheet.addRow({
                    user_id: user.tgId,
                }).commit();
            });

            offset += limit;
        }

        await worksheet.commit();
        await workbook.commit();

        // Читаем файл в буфер
        const buffer = fs.readFileSync(tmpFile.name);

        await telegram.api.sendDocument({
            document: MediaSource.buffer(buffer, { forceUpload: true, filename: 'Пользователи.xlsx' }),
            caption: 'Экспорт пользователей.',
            chat_id: context.from.id
        });

        // Удаляем временный файл
        tmpFile.removeCallback();

        await context.message.send('Экспорт завершен успешно!');
    } catch (error) {
        console.error('Ошибка при экспорте пользователей:', error);
        await context.message.send('Произошла ошибка при экспорте пользователей.');
    }
}

module.exports = {
    getUsersList
}