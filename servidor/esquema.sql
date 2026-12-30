-- Tabela usada por app/_worker.js (partilha com a família, opcional).
CREATE TABLE IF NOT EXISTS albums (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated TEXT NOT NULL);
