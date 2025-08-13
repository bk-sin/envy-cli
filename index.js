// verificar-key.js
import keytar from "keytar";
import chalk from "chalk";

// IMPORTANTE: Debes usar exactamente el mismo nombre de servicio y cuenta
// que usaste en tu script principal para guardar la clave.
const KEYCHAIN_SERVICE = "EnvyCLI";
const KEYCHAIN_ACCOUNT = "sessionKey";

async function checkKeychain() {
  console.log(
    chalk.blue(
      `Buscando credenciales para el servicio: ${chalk.bold(
        KEYCHAIN_SERVICE
      )}...`
    )
  );

  try {
    // Usamos getPassword para leer el secreto
    const storedKey = await keytar.getPassword(
      KEYCHAIN_SERVICE,
      KEYCHAIN_ACCOUNT
    );

    if (storedKey) {
      console.log(chalk.green("\n✔ ¡Se encontró una clave guardada!"));
      console.log(
        chalk.white("----------------------------------------------------")
      );
      console.log(
        chalk.dim("Clave de Cifrado Derivada (en formato hexadecimal):")
      );
      console.log(chalk.yellow(storedKey));
      console.log(
        chalk.white("----------------------------------------------------")
      );
      console.log(
        chalk.dim(
          "\nRecuerda: esta NO es tu Llave Maestra, sino la clave de 256 bits que se derivó de ella."
        )
      );
    } else {
      console.log(
        chalk.yellow(
          "\nNo se encontraron claves guardadas para este servicio y cuenta."
        )
      );
      console.log(
        chalk.dim("Probablemente la sesión expiró o nunca se guardó.")
      );
    }
  } catch (error) {
    console.error(
      chalk.red("Ocurrió un error al intentar leer el Keychain:"),
      error
    );
  }
}

checkKeychain();
