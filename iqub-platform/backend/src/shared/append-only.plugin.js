function addAppendOnlyProtection(schema) {
  schema.pre('save', function protectExistingDocument() {
    if (!this.isNew) {
      throw new Error('Append-only records cannot be updated');
    }
  });

  const updateOperations = [
    'updateOne',
    'updateMany',
    'replaceOne',
    'findOneAndUpdate',
    'findByIdAndUpdate',
  ];

  const deleteOperations = [
    'deleteOne',
    'deleteMany',
    'findOneAndDelete',
    'findByIdAndDelete',
  ];

  for (const operation of [...updateOperations, ...deleteOperations]) {
    schema.pre(operation, function preventMutation() {
      throw new Error('Append-only records cannot be updated or deleted');
    });
  }
}

module.exports = {
  addAppendOnlyProtection,
};
