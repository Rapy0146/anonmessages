

const { register } = require('module');
const { User } = require('../database/models/');
const redis = require('../redis/redis');
const crypto = require('crypto');

require("dotenv").config();

async function cacheUser(user) {
    const key = `${process.env.BOTNAME}:user:${user.tgId}`;
    const value = JSON.stringify(user);
    await redis.set(key, value, 'EX', 600);
}

async function getUser(userId) {
    const key = `${process.env.BOTNAME}:user:${userId}`;

    const cachedUser = await redis.get(key);
    if (cachedUser || cachedUser === undefined) {
        return JSON.parse(cachedUser);
    } else {
        const user = await User.findByPk(userId);
        if (user) {
            await cacheUser(user).catch(error => console.log(error));
            return user;
        } else {
            return null;
        }
    }
}

async function updateUser(userId, newUserData) {
    try {
        const [updatedRowsCount, updatedRows] = await User.update(newUserData, {
            where: {
                tgId: userId
            },
            returning: true
        });

        if (updatedRowsCount === 0 || !updatedRows || updatedRows.length === 0) {
            return null;
        }

        const updatedUser = updatedRows[0];

        await cacheUser(updatedUser);

        return updatedUser;
    } catch (error) {
        console.error('Ошибка при обновлении пользователя:', error);
        throw error;
    }
}

async function registerUser(context) {
    let payload = context.startPayload == undefined ? '' : context.startPayload;

    try {
        const existingUser = await User.findByPk(context.from.id);

        if (!existingUser) {
            await User.create({
                tgId: context.from.id,
                languageCode: context.from.languageCode,
                payload: context.startPayload ?? '',
                username: context.from.username ?? '',
                firstName: context.from.firstName,
                lastSeen: new Date(),
                userToken: generateToken(10),
                invitedBy: payload,
                isPremium: context.from.isPremium(),
                registered: new Date(),
            });

            console.log(`User with ID ${context.from.id} registered successfully.`);
        } else {
            console.log(`User with ID ${context.from.id} already exists.`);
        }
    } catch (error) {
        console.error('Error registering user:', error);
    }
}

function generateToken(length = 10) {
    return crypto.randomBytes(length).toString('hex').slice(0, length);
}

module.exports = {
    cacheUser,
    getUser,
    updateUser,
    registerUser,
    generateToken
};