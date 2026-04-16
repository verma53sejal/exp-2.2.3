require("dotenv").config();

const connectDB = require("../config/db");
const Account = require("../models/Account");
const Transaction = require("../models/Transaction");

const seedAccounts = [
  {
    accountNumber: "ACC1001",
    name: "Aarav Sharma",
    balance: 5000
  },
  {
    accountNumber: "ACC1002",
    name: "Diya Patel",
    balance: 3000
  },
  {
    accountNumber: "ACC1003",
    name: "Kabir Singh",
    balance: 1000
  }
];

const seedData = async () => {
  try {
    await connectDB();

    await Account.deleteMany({});
    await Transaction.deleteMany({});
    await Account.insertMany(seedAccounts);

    console.log("Sample accounts inserted successfully:");
    seedAccounts.forEach((account) => {
      console.log(`${account.accountNumber} | ${account.name} | Balance: ${account.balance}`);
    });

    process.exit(0);
  } catch (error) {
    console.error(`Seeding failed: ${error.message}`);
    process.exit(1);
  }
};

seedData();
