// Liga a loja no seu computador ou em uma hospedagem comum. Na Vercel quem roda é api/index.js.
require('dotenv').config({ quiet: true });
const app = require('./src/app');
const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, () => console.log(`Verde Interior em http://localhost:${PORT}  (painel: /admin)`));
