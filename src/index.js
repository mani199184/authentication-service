require('dotenv').config();
const { createApp } = require('./server');
const { connect } = require('./lib/redis');

const port = process.env.PORT || 3000;

async function start() {
	await connect();
	const app = createApp();
	const server = app.listen(port, () => console.log(`Server listening on ${port}`));
	process.on('SIGINT', () => server.close(() => process.exit(0)));
}

start().catch((err) => {
	console.error('Failed to start', err);
	process.exit(1);
});
