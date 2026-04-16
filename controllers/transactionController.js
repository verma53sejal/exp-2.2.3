const mongoose = require("mongoose");
const Account = require("../models/Account");
const Transaction = require("../models/Transaction");

const transferFunds = async (req, res) => {
  const { fromAccount, toAccount, amount } = req.body;

  if (!fromAccount || !toAccount || amount === undefined) {
    return res.status(400).json({
      success: false,
      message: "fromAccount, toAccount, and amount are required."
    });
  }

  if (fromAccount === toAccount) {
    return res.status(400).json({
      success: false,
      message: "Sender and receiver accounts must be different."
    });
  }

  if (typeof amount !== "number" || Number.isNaN(amount) || amount <= 0) {
    return res.status(400).json({
      success: false,
      message: "Amount must be a valid number greater than 0."
    });
  }

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    // Load both accounts inside the same session so all reads and writes
    // participate in the transaction.
    const sender = await Account.findOne({ accountNumber: fromAccount }).session(session);
    const receiver = await Account.findOne({ accountNumber: toAccount }).session(session);

    if (!sender || !receiver) {
      throw new Error("One or both accounts are invalid.");
    }

    if (sender.balance < amount) {
      throw new Error("Insufficient balance.");
    }

    // Update balances within the transaction. If any later step fails,
    // MongoDB will roll back both balance changes on abort.
    sender.balance -= amount;
    receiver.balance += amount;

    await sender.save({ session });
    await receiver.save({ session });

    // Store a transaction log in the same session so the ledger matches
    // the account balances only when the transfer commits successfully.
    await Transaction.create(
      [
        {
          fromAccount,
          toAccount,
          amount,
          status: "success",
          timestamp: new Date()
        }
      ],
      { session }
    );

    await session.commitTransaction();

    return res.status(200).json({
      success: true,
      message: "Transfer completed successfully.",
      data: {
        fromAccount,
        toAccount,
        amount,
        senderBalance: sender.balance,
        receiverBalance: receiver.balance
      }
    });
  } catch (error) {
    await session.abortTransaction();

    // Failure logs are intentionally saved outside the aborted transaction
    // so there is still an audit trail for rejected transfer attempts.
    try {
      await Transaction.create({
        fromAccount,
        toAccount,
        amount,
        status: "failed",
        timestamp: new Date()
      });
    } catch (logError) {
      console.error(`Failed to save failed transaction log: ${logError.message}`);
    }

    const statusCode =
      error.message === "Insufficient balance." || error.message === "One or both accounts are invalid."
        ? 400
        : 500;

    return res.status(statusCode).json({
      success: false,
      message: error.message || "Transfer failed."
    });
  } finally {
    session.endSession();
  }
};

const getAccounts = async (req, res) => {
  try {
    const accounts = await Account.find().sort({ accountNumber: 1 });

    return res.status(200).json({
      success: true,
      data: accounts
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch accounts."
    });
  }
};

const getTransactions = async (req, res) => {
  try {
    const transactions = await Transaction.find().sort({ timestamp: -1 });

    return res.status(200).json({
      success: true,
      data: transactions
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch transactions."
    });
  }
};

module.exports = {
  transferFunds,
  getAccounts,
  getTransactions
};
