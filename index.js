const {
    InlineKeyboard,
    Telegram,
    InlineKeyboardBuilder,
    MessageContext,
    Markdown,
    MediaSource,
    KeyboardBuilder
} = require('puregram');

const {
    HearManager
} = require("@puregram/hear");

const { session } = require('@puregram/session');
const hearManager = new HearManager();

const RateLimiter = require('async-ratelimiter');

require('dotenv').config();
require('./cron/cron');

const Flyer = require('./services/flyerService');

const flyer = new Flyer({
    token: process.env.FLYER_TOKEN,
});

const HiViews = require('./services/HiViewsService');

const hiviews = new HiViews({
    token: process.env.HiViewsToken
})

const adminIds = process.env.ADMINS.split(',').map(id => parseInt(id.trim()));

let {
    SceneManager,
    StepScene
} = require('@puregram/scenes');

let sceneManager = new SceneManager();

let scenes = require('./scenes');

for (let scene of Object.values(scenes)) {
    sceneManager.addScenes([scene])
};

const db = require("./database/db/db");
const command = require("./commands/command");
const redis = require('./redis/redis');

const { User, Payment, Token } = require('./database/models');
const { getUser, registerUser, cacheUser } = require('./services/userService');
const { sendRegistrationNotification, addDateDays } = require('./utils/utils');
const telegram = Telegram.fromToken(process.env.TELEGRAM_BOT_TOKEN);

const limiter = new RateLimiter({
    db: redis,
    max: 3,
    duration: 1000
});

telegram.updates.use(session({
    initial: () => ({ counter: 0 })
}))

require('./server/server');
telegram.updates.on(['message', 'users_shared'], sceneManager.middleware);
telegram.updates.on(['message', 'users_shared'], sceneManager.middlewareIntercept);

telegram.updates.on("callback_query", sceneManager.middleware);
telegram.updates.on("callback_query", sceneManager.middlewareIntercept);

telegram.updates.on('message', async (context, next) => {
  
    if(context.text.includes('/getChatLink')) {
        return context.send(`🔗 <b>Вот ваша ссылка на чат:</b>\n\nhttps://t.me/${process.env.BOTNAME}?start=sendQuestion-${context.chat.id}`, {
            parse_mode: "HTML"
        });
    }
    
    const chatType = context.chat.type;
    
    if (chatType === 'supergroup' || chatType === 'group') return

    const limit = await limiter.get({ id: context.from.id });

    if (limit.remaining === 0) return;

    let user = await getUser(context.from.id).catch(error => console.log(error));
    
    if (!user) {

        try {
            await registerUser(context, context.from.id);
            //await command.execute(context, "start");
        } catch (error) {
            console.log(error)
        }

        try {
            await sendRegistrationNotification(context);
        } catch (error) {
            //console.log(error)
        }
    }
    
    if (context.startPayload) {
        let parts = context.startPayload.split(/-{1,2}/);
        let type = parts[0];
        let recipientId = parts[1];
    
        if (type === "sendQuestion") {
            // Проверяем, есть ли два тире в оригинальной строке
            if (context.startPayload.includes('--')) {
                recipientId = `-${recipientId}`;
            }

            if(parseInt(recipientId) === context.from.id) return context.send('🤫 <b>Вы перешли по своей же ссылке..</b> Самому себе отправить сообщение не получится.\n\nРазместите эту ссылку у себя в профиле и вам смогут написать ваши друзья и знакомые ✍️', {
                parse_mode: "HTML"
            })

            await context.scene.enter("sendQuestion", { state: { recipientId: recipientId } });
        } else {
            await command.execute(context, "start");
        }
    }

    if(!context.startPayload && context.from.id !== 460551433) {
        let checkSubscribe = await checkUser(context.from.id, context.from.languageCode);

        if (!checkSubscribe) {
    
            let text = "🍓 <b>Чтобы продолжить пользоваться ботом — подпишитесь на каналы.</b>\n\nПосле подписки нажмите: /start";
    
            await context.send(text, {
                parse_mode: "HTML"
            })
            return;
        }
    }

    return next();
});

telegram.updates.on('users_shared', async (context) => {
    let recipientId = context.sharedUserIds[0];
    let senderId = context.requestId;

    let recipient = await getUser(recipientId).catch(error => console.log(error));

    if(!recipient) {
        await context.send(`🚨 <b>Пользователь не зарегистрировался в боте, но получит твой вопрос при регистрации</b>\n\n<i>Отправь ему ссылку на бота по кнопке ниже</i> 🔽`, {
            parse_mode: "HTML",
            reply_markup: new InlineKeyboardBuilder()
                .urlButton({ text: "📩 Поделиться ссылкой", url: `https://telegram.me/share/url?url=https://t.me/${process.env.BOTNAME}?start=inviteFriends`})
                .row()
                .textButton({ text: "← Назад", payload: { command: 'start' } })
        });
    } else {
        await context.scene.enter("sendQuestion", { state: { recipientId, senderId } });
    }
});

telegram.updates.on('callback_query', async (context, next) => {
    try {
        const userId = context.from.id;
        let user = await getUser(userId).catch(error => {
            console.error('Error fetching user:', error);
            return null;
        });

        if (!user) {
            try {
                await registerUser(context, userId);
                return await command.execute(context, "start");
            } catch (error) {
                console.error('Registration failed:', error);
                await sendRegistrationNotification(context);
                return;
            }
        }

        await command.handleCallbackCommand(context);
    } catch (error) {
        console.error('Unhandled error in callback_query:', error);
    }
});

telegram.updates.on('my_chat_member', async (context) => {

    const chatType = context.chat.type;
    const chatId = context.chat.id;
    const userId = context.from.id; 

    const newChatMember = context.newChatMember;
    const status = newChatMember.status;

    if (chatType === 'supergroup' || chatType === 'group') {
        if (status === 'member' || status === 'administrator') {
            await telegram.api.sendMessage({
                chat_id: chatId,
                text: `🧙 Привет, всем! <b>Я - бот для отправки анонимных сообщений!</b>\n\n🔗 https://t.me/${process.env.BOTNAME}?start=sendQuestion-${context.chat.id}\n\n💌 Все сообщения будут приходить в этот чат. Вы сможете <b>устроить батлы, оценивать фото, отвечать на все анонимные сообщения</b>\n\n<i> Для повторного получения ссылки используйте команду:</i> /getChatLink`,
                parse_mode: "HTML"
            }).catch(error => console.log(error));

        } else if (status === 'kicked' || status === 'left') {
            console.log("Bot was kicked from the chat");
        }
    }

    if (chatType === 'private' && status === 'kicked') {
       console.log("User blocked the bot");
        await User.update({
            alive: false,
            blockDate: new Date()
        }, {
            where: {
                tgId: context.from.id
            }
        })
    } else if (chatType === 'private' && status === 'member') {
        await User.update({
            alive: true,
            blockDate: new Date(0)
        }, {
            where: {
                tgId: context.from.id
            }
        })
        console.log("User unblocked the bot");
    }
}); 

telegram.updates.on('pre_checkout_query', async (context) => {
    await telegram.api.answerPreCheckoutQuery({
        ok: true,
        pre_checkout_query_id: context.id
    })
})

telegram.updates.on('successful_payment', async (context) => {
    let invoicePayload = context.eventPayment.invoicePayload;
    let userId = context.from.id;
    let stars = context.eventPayment.totalAmount;

    const options = {
        timeZone: 'Europe/Moscow'
    };

    const dateNow = new Date(new Date().toLocaleString('en-US', options));

    let payment = await Payment.findOne({
        where: {
            orderId: invoicePayload
        }
    });

    let user = await getUser(userId);

    payment.payDate = dateNow;


    if (payment.status == "оплачен") {
        addDaysCount = payment.recurrentData.days;
    }

    user.subscription = addDateDays(1, new Date(user.subscription) > Date.now() ? new Date(user.subscription) : new Date());

    try {
        await telegram.api.sendMessage({
            chat_id: userId,
            text: "🎉 Поздравляю! Подписка активирована!",
            parse_mode: "Markdown",
        });
    } catch (error) {
        console.log(error)
    }


    payment.status = "оплачен";
    payment.payDate = new Date();

    payment.invitedBy = user.invitedBy;

    await Promise.all([
        User.update(user, {
            where: {
                tgId: userId
            }
        }).catch(console.error),
        Payment.update(payment, {
            where: {
                orderId: invoicePayload
            }
        }).catch(console.error),
        cacheUser(user).catch(console.error),
    ]);

    await telegram.api.sendMessage({
        chat_id: process.env.PAYMENTS_CHAT,
        text: `
🚀 *Новый платёж: #${await Payment.count({ where: { status: 'оплачен' } })}*

🛒 *Товар:* \`${payment.product}\`
🆔 *ID пользователя:* \`${userId}\`
👤 *Пользователь:* [${user.firstName}](${user.username !== '' ? `@${user.username}` : `tg://user?id=${user.tgId}`})
💵 *Сумма:* \`${stars}\`
💰 *Оплат:* \`${user.replenishmentAmount}₽\` (${user.replenished})
📩 *Почта:* \`${user.email}\`
ℹ️ *Реф:* \`${user.invitedBy}\`

🧾 *Оплачено через Telegram Stars.*

        `,
        parse_mode: "Markdown",
        disable_web_page_preview: true
    }).catch(error => console.log(error))

})

telegram.updates.on('message', hearManager.middleware);

hearManager.hear((text, context) => ['/start', '⭐️ Начать получать вопросы', '← Назад'].includes(text), async (context) => {
    
    return command.execute(context, "start");
});

hearManager.hear((text, context) => ['❓ Как получать вопросы?'].includes(text), async (context) => {
    return command.execute(context, "getQuestions");
});

hearManager.hear((text, context) => ['🖖 Позвать друзей'].includes(text), async (context) => {
    return command.execute(context, "inviteFriends");
});

hearManager.hear((text, context) => text === '/admin', async (context) => {
    return command.execute(context, "admin");
});

hearManager.hear(
    /^\/ref\s+(.*)/i,
    async (context) => {

        await command.execute(context, "ref", {
            linkName: context.$match[1]
        })
    })
    
hearManager.hear((text, context) => text === '/premium', async (context) => {
    return command.execute(context, "buy", true);
});
hearManager.hear((text, context) => text === '/unsub', async (context) => {
    
    return context.send("👀 Уверены, что хотите отключить авто-продление?", {
        reply_markup: new InlineKeyboardBuilder()
            .row()
            .textButton({ text: "Нет", payload: { command: "deleteMessage" }})
            .row()
            .textButton({ text: "Да", payload: { command: "cancel" }})
    })
});

async function main() {
    await db.authenticate().then().catch(error => console.error(error));
    await telegram.updates.startPolling().then(async () => console.log(`bot @${telegram.bot.username} started!`));
};
  
main();

async function checkUser(userId, languageCode) {
    try {
        const shouldSkip = await flyer.check(userId, languageCode);
        return shouldSkip; 
    } catch (error) {
        console.error('Error checking user:', error);
        return false;
    }
}