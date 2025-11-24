const { DataTypes } = require("sequelize");
const sequelize = require("../db");

const Hotel = sequelize.define(
  "Hotel",
  {
    name: { type: DataTypes.STRING, allowNull: false },
    address: { type: DataTypes.STRING, allowNull: false },
    ownerName: { type: DataTypes.STRING, allowNull: false },
  },
  { tableName: "hotels" }
);

module.exports = Hotel;
