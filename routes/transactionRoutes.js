const express = require("express");
const {
  transferFunds,
  getAccounts,
  getTransactions
} = require("../controllers/transactionController");

const router = express.Router();

router.get("/accounts", getAccounts);
router.get("/transactions", getTransactions);
router.post("/transfer", transferFunds);

module.exports = router;
