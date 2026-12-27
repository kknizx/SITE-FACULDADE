// Cria as tabelas e, só na primeira vez, coloca as plantas iniciais.
const db = require('./db');
const plantas = require('./catalogo-inicial');

module.exports = async function iniciar() {
  await db.tx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(727003)'); // várias instâncias podem ligar juntas
    await c.query(require('fs').readFileSync(require('path').join(__dirname, 'schema.sql'), 'utf8'));
    const { rowCount } = await c.query(`INSERT INTO ajustes VALUES ('catalogo_inicial','sim') ON CONFLICT DO NOTHING`);
    if (!rowCount) return;
    for (const p of plantas) {
      const k = Object.keys(p);
      await c.query(`INSERT INTO produtos (${k.join(',')}) VALUES (${k.map((_x, i) => '$' + (i + 1)).join(',')}) ON CONFLICT DO NOTHING`, k.map((x) => p[x]));
    }
  });
};
