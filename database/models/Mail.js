const {
    DataTypes,
    Model,
    Sequelize
} = require('sequelize');

const db = require('../db/db');

class Mail extends Model {}

Mail.init({
    id: {
        type: DataTypes.STRING,
        allowNull: false,
        primaryKey: true
    },
    status: {
        type: DataTypes.STRING,
        defaultValue: 'в очереди'
    },
    frequency: {
        type: DataTypes.STRING,
        defaultValue: ''
    },
    timeElapsed: {
        type: DataTypes.STRING,
        defaultValue: ''
    },
    timeLeft: {
        type: DataTypes.STRING,
        defaultValue: ''
    },
    name: {
        type: DataTypes.STRING,
        defaultValue: ''
    },
    languageCodes: {
        type: Sequelize.JSONB
      },
    users: {
        type: Sequelize.JSONB,
        defaultValue: []
      },
      data: {
        type: Sequelize.JSONB
      },
    message_id: {
        type: DataTypes.STRING
    },
    from_id: {
        type: DataTypes.STRING
    },
    success: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    error: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    allViews: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    registered: {
        type: DataTypes.DATE,
        allowNull: false
    }
}, {
    sequelize: db,
    modelName: 'Mail',
    tableName: 'Mails',
    timestamps: false,
    indexes: [
        { fields: ['users'] } // Добавляем индекс для поля users
    ]
});

(async () => {
    try {
        await Mail.sync({
            alter: true
        });
        console.log('Модель Mail успешно синхронизирована с базой данных.');
    } catch (error) {
        console.error('Ошибка при синхронизации модели Mail:', error);
    }
})();

module.exports = Mail;