const express = require('express');
const { configureDeploymentApp } = require('./src/deployment');

module.exports = configureDeploymentApp(express());
