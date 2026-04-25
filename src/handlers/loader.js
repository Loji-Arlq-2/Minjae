const fs   = require('fs');
const path = require('path');

async function loadCommands(client) {
  const commandsPath = path.join(__dirname, '../commands');
  const categories   = fs.readdirSync(commandsPath);

  for (const category of categories) {
    const categoryPath = path.join(commandsPath, category);
    if (!fs.statSync(categoryPath).isDirectory()) continue;

    const files = fs.readdirSync(categoryPath).filter(f => f.endsWith('.js'));
    for (const file of files) {
      const command = require(path.join(categoryPath, file));
      if (command.data && command.execute) {
        client.commands.set(command.data.name, command);
        console.log(`  ✔ Commande chargée : /${command.data.name}`);
      }
    }
  }
  console.log(`✅ ${client.commands.size} commandes chargées`);
}

async function loadEvents(client) {
  const eventsPath = path.join(__dirname, '../events');
  const files      = fs.readdirSync(eventsPath).filter(f => f.endsWith('.js'));

  for (const file of files) {
    const event = require(path.join(eventsPath, file));
    if (event.once) {
      client.once(event.name, (...args) => event.execute(...args, client));
    } else {
      client.on(event.name, (...args) => event.execute(...args, client));
    }
    console.log(`  ✔ Événement chargé : ${event.name}`);
  }
  console.log(`✅ ${files.length} événements chargés`);
}

module.exports = { loadCommands, loadEvents };