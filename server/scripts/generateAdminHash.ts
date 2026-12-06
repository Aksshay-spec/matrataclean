const bcrypt = require("bcrypt");

const password = "MatrataAdmin@@123";

bcrypt.hash(password, 10).then((hash: string) => {
  console.log("\nPassword :", password);
  console.log("Hash      :", hash);
});