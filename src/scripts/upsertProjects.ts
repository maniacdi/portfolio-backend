import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Project from '../models/Project';

dotenv.config();

/**
 * Crea o actualiza (por slug) cada proyecto de src/scripts/data/*.json.
 * No borra nada: los proyectos que no tienen JSON se quedan como están.
 *
 *   npm run upsert:projects              -> todos los JSON
 *   npm run upsert:projects -- labesco   -> solo data/labesco.json
 */
const DATA_DIR = join(__dirname, 'data');

const upsertProjects = async () => {
  const only = process.argv.slice(2);
  const files = readdirSync(DATA_DIR)
    .filter((f) => f.endsWith('.json'))
    .filter((f) => only.length === 0 || only.includes(f.replace(/\.json$/, '')));

  if (files.length === 0) {
    console.error('❌ No hay JSON que cargar en', DATA_DIR);
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/portfolio');
    console.log('✅ Conectado a MongoDB');

    for (const file of files) {
      const data = JSON.parse(readFileSync(join(DATA_DIR, file), 'utf8'));
      if (!data.slug) throw new Error(`${file} no tiene slug`);
      const existing = await Project.exists({ slug: data.slug });
      await Project.findOneAndUpdate({ slug: data.slug }, data, {
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      });
      console.log(`${existing ? '♻️  Actualizado' : '🌱 Creado'}: ${data.slug}`);
    }

    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
};

upsertProjects();
