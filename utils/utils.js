const {
    InlineKeyboard,
    Telegram,
    InlineKeyboardBuilder,
    MessageContext,
    Markdown,
    MediaSource,
    KeyboardBuilder
} = require('puregram');

require('dotenv').config();

const telegram = Telegram.fromToken(process.env.TELEGRAM_BOT_TOKEN);

async function sendAnonymousMessage(data, userId) {

    let sender = data.sender;

    let keyboard = new InlineKeyboardBuilder()
        .textButton({
            text: "💭 Ответить",
            payload: {
                command: 'sendQuestion',
                sender
            }
        })
        .textButton({
            text: "🤷‍♂️ Кто автор?",
            payload: {
                command: 'author',
                sender
            }
        })

    const entities = JSON.parse(data.entities ?? '[]')

    if (data.attachment) {

        const [type, fileId] = data.attachment.split(':')

        let upperMenthod = type.charAt(0).toUpperCase() + type.slice(1);

        const sentMessage = await telegram.api[`send${upperMenthod}`]({
            [type]: MediaSource.fileId(fileId),
            caption_entities: entities,
            caption: data.content ?? '',
            chat_id: userId,
            parse_mode: data.parseMode ?? 'HTML',
            reply_markup: keyboard,
            disable_notification: true,
            disable_web_page_preview: data.disablePreview ?? false
        })

        return new MessageContext({
            payload: sentMessage,
            telegram,
            type: 'message'
        })
    }

    const sentMessage = await telegram.api.sendMessage({
        chat_id: userId,
        text: data.content ?? '',
        parse_mode: data.parseMode ?? 'HTML',
        reply_markup: keyboard,
        disable_notification: true,
    })

    return new MessageContext({
        payload: sentMessage,
        telegram,
        type: 'message'
    })
}

async function sendPost(data, userId) {
    const entities = JSON.parse(data.entities ?? '[]')

    if (data.attachment) {

        const [type, fileId] = data.attachment.split(':')

        let upperMenthod = type.charAt(0).toUpperCase() + type.slice(1);

        const sentMessage = await telegram.api[`send${upperMenthod}`]({
            [type]: MediaSource.fileId(fileId),
            caption_entities: entities,
            caption: data.content ?? '',
            chat_id: userId,
            reply_markup: data.keyboard ? JSON.parse(data.keyboard) : undefined,
            disable_notification: true,
            disable_web_page_preview: data.disablePreview ?? false
        })

        return new MessageContext({
            payload: sentMessage,
            telegram,
            type: 'message'
        })
    }

    const sentMessage = await telegram.api.sendMessage({
        chat_id: userId,
        text: data.content ?? '',
        entities,
        reply_markup: data.keyboard ? JSON.parse(data.keyboard) : undefined,
        disable_notification: true,
        disable_web_page_preview: data.disablePreview ?? false
    })

    return new MessageContext({
        payload: sentMessage,
        telegram,
        type: 'message'
    })
}

async function sendRegistrationNotification(context) {
    try {
        await telegram.api.sendMessage({
            text: `premium: ${context.from.isPremium() === undefined ? "нет" : "да"}\n\ntgId: ${context.from.id}\nname: ${context.from.firstName}\nusername: ${context.from.username == undefined ? 'none' : 't.me/' + context.from.username}\nlanguage: ${context.from.languageCode}\n\npayload: ${context.startPayload}`,
            chat_id: process.env.REGISTRATIONS
        });
    } catch (error) {
        //console.error('Failed to send registration notification:', error);
    }
}

const unixStampLeft = (stamp, accurate = true) => {

    stamp = stamp / 1000

    const seconds = stamp % 60
    stamp = (stamp - seconds) / 60

    const minutes = stamp % 60
    stamp = (stamp - minutes) / 60

    const hours = stamp % 24
    const days = (stamp - hours) / 24
    const months = days / 30

    const result = []

    if (!accurate) {
        if (months > 0) result.push(`${Math.floor(months)} months.`)
    }

    if (days > 0) result.push(`${Math.floor(days)} days.`)
    if (hours > 0) result.push(`${Math.floor(hours)} hours.`)

    if (accurate) {
        if (minutes > 0) result.push(`${Math.floor(minutes)} minutes.`)
        if (seconds > 0) result.push(`${Math.floor(seconds)} seconds.`)
    }

    return result.join(' ')
}

function isVip(user) {
    return new Date(user.subscription).getTime() > Date.now() ? true : false
}

function addDateDays(days, source) {
    const newDate = new Date()
  
    const date = Date.now() > source.valueOf() ? newDate : source
  
    date.setDate(date.getDate() + days)
    date.setHours(newDate.getHours())
    date.setMinutes(newDate.getMinutes())
    date.setSeconds(newDate.getSeconds())
  
    return date
}

module.exports = {
    sendAnonymousMessage,
    sendPost,
    sendRegistrationNotification,
    unixStampLeft,
    isVip,
    addDateDays
};