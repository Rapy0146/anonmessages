const { Mail } = require("../database/models");
const chunk = require('lodash.chunk');
const { KeyboardBuilder, InlineKeyboardBuilder, InlineKeyboard } = require("puregram")

async function mailingKeyboard() {

    let mail = await Mail.findAll({
        attributes: {
            exclude: ['users']
        }
    });

    const elements = chunk(mail, 10)[0]

    let keyboard;

    if (elements !== undefined) {
        keyboard = elements.map(
            (elem) => {
                return InlineKeyboard.textButton({
                    text: `${elem.name} | ${elem.status} 👁 ${elem.success}/${elem.allViews}`,
                    payload: {
                        command: "mailingMenu",
                        id: elem.id,
                    }
                })
            }
        );
    }

    if (keyboard === undefined) {
        keyboard = [];
    }

    const buttons = [
        ...keyboard,
    ]

    buttons.push(
        InlineKeyboard.textButton({
            text: '✏️ Создать рассылку',
            payload: {
                command: "createDistribution",
            }
        }),
        InlineKeyboard.textButton({
            text: '↩️ Назад',
            payload: {
                command: "admin",
            }
        })
    );

    return InlineKeyboard.keyboard(buttons);
}

module.exports = {
    mailingKeyboard
};