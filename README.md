# anonmessages

Telegram bot for anonymous questions and messages, built on Node.js.

## Stack

- **Node.js** with [puregram](https://github.com/nitreojs/puregram) (Telegram Bot API), scenes, sessions
- **PostgreSQL** via Sequelize (`database/`)
- **Redis** via ioredis (`redis/`)
- **Fastify** HTTP server, port 1909, for payment callbacks (`server/`)
- **CloudPayments**: one-off and recurrent payments (`services/recurrentService.js`); Telegram Stars (`services/starsService.js`)
- **croner**: scheduled jobs (`cron/`)
- Ad/promo integrations: Flyer, GramAds, HiViews

## Structure

```
index.js            bot entry point
distribution.js     mass mailing logic
commands/           user and admin commands
scenes/             multi-step dialogs
services/           payments, keyboards, export, ad services
database/           Sequelize connection and models (User, Payment, Mail, Token)
redis/              Redis client
server/             Fastify server (payment callbacks)
cron/               scheduled jobs
utils/              helpers and constants
```

## Setup

```bash
yarn install
cp .env.example .env   # fill in values
node index.js          # in production it runs under PM2
```

All secrets live in `.env`. It is never committed. See `.env.example` for the list of variables.
