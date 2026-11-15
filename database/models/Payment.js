const {
    DataTypes,
    Model,
    Sequelize
} = require('sequelize');

const db = require('../db/db');

class Payment extends Model {}

Payment.init({
    id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
    },
    failCounter: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
    },
    orderId: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    registered: {
        type: DataTypes.DATE,
        allowNull: false,
    },
    userId: {
        type: DataTypes.BIGINT,
        allowNull: false
    },
    email: {
        type: DataTypes.STRING,
        allowNull: false
    },
    payDate: {
        type: DataTypes.DATE,
        defaultValue: new Date(0),
        allowNull: false
    },
    amount: {
        type: DataTypes.DOUBLE,
        allowNull: false,
    },
    status: {
        type: DataTypes.STRING,
        defaultValue: "не оплачен",
        allowNull: false
    },
    product: {
        type: DataTypes.STRING,
        allowNull: false
    },
    properties: {
        type: DataTypes.JSONB,
        allowNull: false
    },
    recurrentFailData: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {
            amount: 99,
            days: 1
        }
    },
    recurrentData: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {
            days: 7
        }
    },
    bot: {
        type: DataTypes.STRING,
        defaultValue: "",
    },
    invitedBy: {
        type: DataTypes.STRING,
        defaultValue: "",
    }
}, {
    sequelize: db,
    modelName: 'Payment',
    tableName: 'payments',
    timestamps: false
});

(async () => {
    try {
        await Payment.sync({
            alter: true
        });
        console.log('Модель Payment успешно синхронизирована с базой данных.');
    } catch (error) {
        console.error('Ошибка при синхронизации модели Payment:', error);
    }
})();

module.exports = Payment;