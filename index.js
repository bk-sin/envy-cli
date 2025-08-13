#!/usr/bin/env node

import { Command } from "commander";
import inquirer from "inquirer";
import chalk from "chalk";
import axios from "axios";
import fs from "fs/promises";
import keytar from "keytar";
import crypto from "crypto";
import util from "util";

// --- Constantes de Configuración ---
const KEYCHAIN_SERVICE = "EnvyCLI";
const KEYCHAIN_ACCOUNT = "sessionKey";

// Convertimos pbkdf2 a una función basada en promesas para usar con async/await
const scrypt = util.promisify(crypto.scrypt);

// --- SIMULACIÓN DE LA API (sin cambios) ---
const api = {
  /* ... (mismo código de API simulada que antes) ... */
};
api.getProjects = async (authToken) => {
  /* ... */ return [
    {
      id: "proj_1",
      name: "🚀 Plataforma Principal",
      environments: ["development", "staging", "production"],
    } /* ... */,
  ];
};
api.getSecrets = async (authToken, projectId, environment) => {
  /* ... */ return (
    {
      proj_1: {
        development: {
          DATABASE_URL: "postgres://dev:pass@localhost:5432/main",
        },
      },
    }["proj_1"]?.[environment] || {}
  );
};

// --- NUEVO CEREBRO: Gestión de la Clave de Sesión ---

async function getSessionKey() {
  console.log(chalk.dim("Buscando clave de sesión segura..."));

  // 1. Intentamos obtener la clave del Keychain del SO
  let sessionKey = await keytar.getPassword(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT);
  console.log(Buffer.from(sessionKey, "hex"));
  if (sessionKey) {
    console.log(chalk.green("✔ Clave de sesión encontrada en el Keychain."));
    // En un entorno real, el SO podría pedir permiso aquí (Touch ID, etc.)
    return Buffer.from(sessionKey, "hex");
  }

  // 2. Si no se encuentra, iniciamos el flujo de la Llave Maestra
  console.log(
    chalk.yellow(
      "No se encontró una sesión activa. Se requiere la Llave Maestra."
    )
  );

  const { masterKey } = await inquirer.prompt([
    {
      type: "password",
      name: "masterKey",
      message: "Por favor, introduce tu Llave Maestra:",
      mask: "•",
    },
  ]);

  if (!masterKey) {
    throw new Error("La Llave Maestra no puede estar vacía.");
  }

  // 3. Derivamos una clave de cifrado fuerte a partir de la Llave Maestra
  // ¡NUNCA usamos la Llave Maestra directamente para cifrar!
  console.log(chalk.dim("Derivando clave de cifrado..."));
  // En una app real, el salt debería ser único por usuario y guardarse en la DB.
  const salt = "una-sal-estatica-para-este-ejemplo";
  const derivedKey = await scrypt(masterKey, salt, 32); // 32 bytes = 256 bits

  // 4. Preguntamos al usuario si quiere guardar la clave derivada en el Keychain
  const { saveToKeychain } = await inquirer.prompt([
    {
      type: "confirm",
      name: "saveToKeychain",
      message:
        "¿Quieres guardar esta sesión de forma segura en el Keychain para no tener que escribir tu Llave Maestra de nuevo?",
      default: true,
    },
  ]);

  if (saveToKeychain) {
    await keytar.setPassword(
      KEYCHAIN_SERVICE,
      KEYCHAIN_ACCOUNT,
      derivedKey.toString("hex")
    );
    console.log(
      chalk.green("✔ La sesión se ha guardado de forma segura en el Keychain.")
    );
  }

  return derivedKey;
}

// --- LÓGICA DEL COMANDO 'PULL' (ACTUALIZADA) ---

async function pullCommand() {
  try {
    // 1. OBTENEMOS LA CLAVE DE SESIÓN
    const encryptionKey = await getSessionKey();
    if (!encryptionKey) {
      console.log(chalk.yellow("Operación cancelada."));
      return;
    }
    console.log(
      chalk.blue.bold(
        "\nSesión segura activa. Procediendo a descargar secretos..."
      )
    );

    // 2. El resto del flujo es similar, pero ahora tenemos la clave
    const authToken = "fake-auth-token"; // Esto vendría del login normal
    const projects = await api.getProjects(authToken);

    // ... (resto del código de inquirer para seleccionar proyecto y entorno, sin cambios) ...
    const { selectedProject } = await inquirer.prompt([
      {
        type: "list",
        name: "selectedProject",
        message: "Proyecto:",
        choices: projects.map((p) => ({ name: p.name, value: p.id })),
      },
    ]);
    const projectDetails = projects.find((p) => p.id === selectedProject);
    const { selectedEnvironment } = await inquirer.prompt([
      {
        type: "list",
        name: "selectedEnvironment",
        message: "Entorno:",
        choices: projectDetails.environments,
      },
    ]);

    // 3. Obtenemos los secretos (que en la realidad vendrían cifrados)
    const encryptedSecrets = await api.getSecrets(
      authToken,
      selectedProject,
      selectedEnvironment
    );

    // --- PUNTO CLAVE ---
    // Aquí es donde usarías la 'encryptionKey' para descifrar los 'encryptedSecrets'
    // Por ejemplo: const decryptedSecrets = decrypt(encryptedSecrets, encryptionKey);
    // Como nuestra API es simulada, saltamos este paso y usamos los datos directamente.
    const decryptedSecrets = encryptedSecrets;
    console.log(chalk.dim("Secretos descifrados localmente..."));
    // --------------------

    if (Object.keys(decryptedSecrets).length === 0) {
      console.log(
        chalk.yellow("No se encontraron secretos para esta selección.")
      );
      return;
    }

    const envContent = Object.entries(decryptedSecrets)
      .map(([key, value]) => `${key}="${value}"`)
      .join("\n");
    const finalContent = `# Generado por Envy CLI...\n\n${envContent}`;
    await fs.writeFile(".env", finalContent);

    console.log(chalk.green.bold("\n🎉 ¡Listo! Archivo .env creado."));
  } catch (error) {
    console.error(chalk.red("\nHa ocurrido un error:"), error.message);
  }
}

// --- CONFIGURACIÓN DE LA CLI (sin cambios) ---
const program = new Command();
program
  .name("envy")
  .description("CLI segura para variables de entorno.")
  .version("1.1.0");
program
  .command("pull")
  .description("Descarga variables a un archivo .env local.")
  .action(pullCommand);
program.parse(process.argv);
