let {
    StepScene
} = require('@puregram/scenes');

const {
    Markdown,
    HTML,
    InlineKeyboard,
    KeyboardBuilder,
    InlineKeyboardBuilder,
    Telegram,
    PhotoAttachment,
    MessageContext,
    UsersSharedContext,
} = require("puregram");

const axios = require('axios');
const { sendAnonymousMessage } = require('../../utils/utils');
const { getUser } = require('../../services/userService');
const { User } = require('../../database/models');
const db = require("./../../database/db/db");

require('dotenv').config();

const telegram = new Telegram({
    token: process.env.TELEGRAM_BOT_TOKEN,
});

module.exports = new StepScene(
    'sendQuestion', [
        async (context) => {

            let text = `<b>🥷🏻 Задай </b><b><u>анонимный вопрос</u> этому человеку</b>\n\nСпроси его обо всем, что тебе интересно, и он получит твое сообщение <b>анонимно</b> 😶‍🌫️\n\n<b><u>⁉️ Твой вопрос:</u></b>`;
            if (context.scene.step.firstTime) {

                if (context instanceof MessageContext) {
                    if(context.chat.type === 'private') {
                        context.scene.state.user_id = context.from.id;
                    } else {
                        context.scene.state.user_id = context.chat.id;
                    }
                } else if(context instanceof UsersSharedContext) {
                    context.scene.state.user_id = context.from.id;
                } else {    
                    if(context.message.chat.type == 'private') {
                        context.scene.state.user_id = context.from.id;
                    } else {
                        context.scene.state.user_id = context.message.chat.id;
                    }
                }

                return telegram.api.sendMessage({
                    chat_id: context.scene.state.user_id,
                    text: text,
                    parse_mode: "HTML",
                }).catch(e => console.error("Ошибка при отправке сообщения:", e.message ));
            }

            if (context.hasAttachment()) {
                const attachment = context.attachment

                const type = attachment.attachmentType
                const fileId = attachment instanceof PhotoAttachment
                    ? attachment.bigSize.fileId
                    : (attachment).fileId

                context.scene.state.attachment = `${type}:${fileId}`;
            } else {
                delete context.scene.state.attachment
            }

            if (context.hasText || context.hasCaption) {
                let content = `❓ <b>Новый вопрос!</b>\n\n👤 Аноним:
<code>${context.text ?? context.caption ?? '...'}</code>

@${process.env.BOTNAME}`;

                context.scene.state.content = content;
            }

            if (context.hasEntities() || context.hasCaptionEntities()) {
                const entities = context.captionEntities ? context.captionEntities : context.entities ?? []

                const json = entities.map(entity => entity);
                const stringified = JSON.stringify(json);
                context.scene.state.entities = stringified;
            } else {
                context.scene.state.entities = '[]'
            }

                context.scene.state.sender = context.scene.state.user_id;

            const data = context.scene.state;

            await sendAnonymousMessage(data, context.scene.state.recipientId).catch(error => console.log(`Ошибка при отправке анонимного сообщения: ${error.message}`));

          //  await SendPostToChat(context.scene.state.user_id).catch(error => console.log(error));
          //  await SendPostToChat(context.scene.state.recipientId).catch(error => console.log(error));
            
            await telegram.api.sendMessage({
                chat_id: context.scene.state.user_id,
                text: `📨 <b>Твой вопрос отправлен анонимно</b>`,
                parse_mode: "HTML",
                reply_markup: new InlineKeyboardBuilder()
                    .textButton({ text: "🔙 Назад", payload: { command: 'start' } })
            }).catch(e => console.error("Ошибка при отправке сообщения:", e.message ));

            await Promise.all([
                User.increment('questionReceived', {
                    where: { tgId: context.scene.state.recipientId }
                }).catch(e => console.log(e)),
                User.increment('questionSent', {
                    where: { tgId: context.from.id }
                }).catch(e => console.log(e))
            ]);

            return context.scene.leave();
        }
    ])


async function SendPostToChat(chatId) {
    
    const token = process.env.GRAMADS_TOKEN;

    const sendPostDto = {
        SendToChatId: chatId
    };

    try {
        const response = await axios.post("https://api.gramads.net/ad/SendPost", sendPostDto, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        const result = response.data;
    } catch (error) {
        console.error('Ошибка при отправке:', error);
    }
}