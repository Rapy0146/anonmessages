const {
    DataTypes,
    Model,
    Sequelize
} = require('sequelize');

const db = require('../db/db');

class Token extends Model {}

Token.init({
    tgId: {
        type: DataTypes.BIGINT,
    },
    token: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
    },
    amount: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    accountId: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    email: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    description: {
        type: DataTypes.STRING,
        defaultValue: 'Премиум доступ'
    },
    invoiceId: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    nextPayment: {
        type: DataTypes.DATE,
        allowNull: false,
    },
    successPayments: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    errorPayments: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    totalSum: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    totalFee: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    active: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    registration: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    }
}, {
    sequelize: db,
    modelName: 'Token',
    tableName: 'tokens',
    timestamps: false
});

(async () => {
    try {
        await Token.sync({
            alter: true
        });
        console.log('Модель Token успешно синхронизирована с базой данных.');
    } catch (error) {
        console.error('Ошибка при синхронизации модели Token:', error);
    }
})();

module.exports = Token;