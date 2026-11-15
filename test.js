const { Op } = require('sequelize');
const { Token } = require('./database/models/');

async function test() {
    const tokens = await Token.findAll({
        where: {
        }
    });

    console.log(tokens);

    console.log(await Token.count())
}

test();