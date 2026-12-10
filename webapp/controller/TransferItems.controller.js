
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/Item",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (
    Controller,
    Item,
    MessageBox,
    MessageToast
) {
    "use strict";

    return Controller.extend(
        "interplant.stock.storemanager.storemanager.controller.TransferItems",
        {

            onInit: function () {
                this._bIsDraft = false;
                this._aStockBalances = [];
                this._aAvailableMaterials = [];
                this._mMaterialNames = {};

                this.getOwnerComponent().getRouter()
                    .getRoute("TransferItems")
                    .attachPatternMatched(
                        this._onRouteMatched,
                        this
                    );
            },

            // -----------------------------------------
            // Route Matched
            // -----------------------------------------

            _onRouteMatched: function (oEvent) {
                this._sTransferId =
                    oEvent.getParameter("arguments").transferId;

                this._oTransferContext = null;
                this._aStockBalances = [];
                this._aAvailableMaterials = [];
                this._mMaterialNames = {};

                this.byId("materialSelect").destroyItems();
                this.byId("batchNumber").destroyItems();

                this.byId("materialSelect").setSelectedKey("");
                this.byId("batchNumber").setSelectedKey("");

                this.byId("availableQty").setNumber("0.000");
                this.byId("requestedQty").setValue("");

                this._setEditMode(false, 0);

                this._loadMaterialNames();
                this._loadTransfer();
            },

            // -----------------------------------------
            // Edit Mode
            // -----------------------------------------

            _setEditMode: function (bIsDraft, iItemCount) {
                this._bIsDraft = bIsDraft;

                this.byId("materialSelect").setEnabled(bIsDraft);
                this.byId("batchNumber").setEnabled(bIsDraft);
                this.byId("requestedQty").setEnabled(bIsDraft);

                this.byId("addItemButton").setVisible(bIsDraft);
                this.byId("addItemButton").setEnabled(bIsDraft);

                this.byId("submitButton").setVisible(bIsDraft);
                this.byId("submitButton").setEnabled(
                    bIsDraft && iItemCount > 0
                );

                this._updateItemDeleteButtons();
            },

            // -----------------------------------------
            // Load Material Names
            // -----------------------------------------

            _loadMaterialNames: function () {
                var oInventoryModel =
                    this.getOwnerComponent().getModel("inventory");

                if (!oInventoryModel) {
                    return Promise.resolve();
                }

                var oBinding =
                    oInventoryModel.bindList("/Materials");

                return oBinding.requestContexts(0, 1000)
                    .then(function (aContexts) {
                        this._mMaterialNames = {};

                        aContexts.forEach(function (oContext) {
                            var oMaterial = oContext.getObject();
                            var sMaterialID = String(oMaterial.ID);

                            var sName =
                                oMaterial.materialCode || "";

                            if (oMaterial.description) {
                                sName = sName
                                    ? sName + " - " + oMaterial.description
                                    : oMaterial.description;
                            }

                            this._mMaterialNames[sMaterialID] =
                                sName || sMaterialID;

                        }.bind(this));

                        var oTableBinding =
                            this.byId("itemsTable").getBinding("items");

                        if (oTableBinding) {
                            oTableBinding.refresh();
                        }

                    }.bind(this))
                    .catch(function (oError) {
                        console.error(
                            "Unable to load material names:",
                            oError
                        );
                    });
            },

            formatMaterialName: function (sMaterialID) {
                if (!sMaterialID) {
                    return "-";
                }

                return this._mMaterialNames[String(sMaterialID)] ||
                    sMaterialID;
            },

            // -----------------------------------------
            // Load Transfer Request
            // -----------------------------------------

            _loadTransfer: function () {
                var oModel =
                    this.getOwnerComponent().getModel();

                var sPath =
                    "/TransferRequests(" + this._sTransferId + ")";

                var oBinding = oModel.bindContext(
                    sPath,
                    null,
                    {
                        $expand: "items"
                    }
                );

                oBinding.requestObject().then(function (oTransfer) {
                    this._oTransferContext =
                        oBinding.getBoundContext();

                    this.getView().setBindingContext(
                        this._oTransferContext
                    );

                    var iItemCount = oTransfer.items
                        ? oTransfer.items.length
                        : 0;

                    var bIsDraft =
                        String(oTransfer.status || "")
                            .trim()
                            .toUpperCase() === "DRAFT";

                    this._setEditMode(
                        bIsDraft,
                        iItemCount
                    );

                    if (bIsDraft) {
                        this._loadSourceStock(oTransfer);
                    }

                }.bind(this)).catch(function (oError) {
                    MessageBox.error(
                        "Unable to load transfer: " +
                        oError.message
                    );
                });
            },

            // -----------------------------------------
            // Load Source Stock
            // -----------------------------------------

            _loadSourceStock: function (oTransfer) {
                var oInventoryModel =
                    this.getOwnerComponent().getModel("inventory");

                if (!oInventoryModel) {
                    MessageBox.error(
                        "Inventory model is not available."
                    );
                    return;
                }

                var oStockBinding =
                    oInventoryModel.bindList("/StockBalances");

                oStockBinding.requestContexts(0, 1000)
                    .then(function (aContexts) {
                        this._aStockBalances = [];

                        aContexts.forEach(function (oContext) {
                            var oStock = oContext.getObject();

                            var bSamePlant =
                                String(oStock.plant_ID) ===
                                String(oTransfer.sourcePlant_ID);

                            var bSameStorageLocation =
                                String(oStock.storageLocation_ID) ===
                                String(oTransfer.sourceStorageLocation_ID);

                            if (!bSamePlant || !bSameStorageLocation) {
                                return;
                            }

                            var nUnrestricted =
                                Number(oStock.unrestrictedQty || 0);

                            var nReserved =
                                Number(oStock.reservedQty || 0);

                            var nAvailable =
                                nUnrestricted - nReserved;

                            if (nAvailable > 0) {
                                oStock.availableQty = nAvailable;
                                this._aStockBalances.push(oStock);
                            }

                        }.bind(this));

                        this._loadAvailableMaterials();

                    }.bind(this))
                    .catch(function (oError) {
                        console.error(oError);

                        MessageBox.error(
                            "Unable to load source stock: " +
                            oError.message
                        );
                    });
            },

            // -----------------------------------------
            // Load Available Materials
            // -----------------------------------------

            _loadAvailableMaterials: function () {
                var oInventoryModel =
                    this.getOwnerComponent().getModel("inventory");

                var oMaterialBinding =
                    oInventoryModel.bindList("/Materials");

                oMaterialBinding.requestContexts(0, 1000)
                    .then(function (aContexts) {
                        var oSelect =
                            this.byId("materialSelect");

                        oSelect.destroyItems();

                        this._aAvailableMaterials = [];

                        var oMaterialMap = {};

                        aContexts.forEach(function (oContext) {
                            var oMaterial = oContext.getObject();

                            var sMaterialID =
                                String(oMaterial.ID);

                            var bAvailable =
                                this._aStockBalances.some(
                                    function (oStock) {
                                        return String(oStock.material_ID) ===
                                            sMaterialID;
                                    }
                                );

                            if (
                                bAvailable &&
                                !oMaterialMap[sMaterialID]
                            ) {
                                oMaterialMap[sMaterialID] = true;

                                this._aAvailableMaterials.push(oMaterial);

                                oSelect.addItem(new Item({
                                    key: sMaterialID,
                                    text:
                                        (oMaterial.materialCode || "") +
                                        " - " +
                                        (oMaterial.description || "")
                                }));
                            }

                        }.bind(this));

                        oSelect.setSelectedKey("");

                        if (oSelect.getItems().length === 0) {
                            MessageToast.show(
                                "No materials with available stock found."
                            );
                        }

                    }.bind(this))
                    .catch(function (oError) {
                        MessageBox.error(
                            "Unable to load materials: " +
                            oError.message
                        );
                    });
            },

            // -----------------------------------------
            // Material Selection
            // -----------------------------------------

            onMaterialChange: function () {
                if (!this._bIsDraft) {
                    return;
                }

                var sMaterialID =
                    this.byId("materialSelect").getSelectedKey();

                var oBatchSelect =
                    this.byId("batchNumber");

                oBatchSelect.destroyItems();
                oBatchSelect.setSelectedKey("");

                this.byId("availableQty").setNumber("0.000");
                this.byId("requestedQty").setValue("");

                if (!sMaterialID) {
                    return;
                }

                this._aStockBalances.forEach(function (oStock) {
                    if (
                        String(oStock.material_ID) ===
                        String(sMaterialID)
                    ) {
                        var bAlreadyAdded =
                            oBatchSelect.getItems().some(
                                function (oItem) {
                                    return String(oItem.getKey()) ===
                                        String(oStock.batchNumber);
                                }
                            );

                        if (!bAlreadyAdded) {
                            oBatchSelect.addItem(new Item({
                                key: String(oStock.batchNumber),
                                text: String(oStock.batchNumber)
                            }));
                        }
                    }
                });
            },

            // -----------------------------------------
            // Batch Selection
            // -----------------------------------------

            onBatchChange: function () {
                if (!this._bIsDraft) {
                    return;
                }

                var sMaterialID =
                    this.byId("materialSelect").getSelectedKey();

                var sBatch =
                    this.byId("batchNumber").getSelectedKey();

                var nAvailable = 0;

                this._aStockBalances.forEach(function (oStock) {
                    if (
                        String(oStock.material_ID) ===
                            String(sMaterialID) &&
                        String(oStock.batchNumber) ===
                            String(sBatch)
                    ) {
                        nAvailable += Number(oStock.availableQty || 0);
                    }
                });

                this.byId("availableQty").setNumber(
                    nAvailable.toFixed(3)
                );

                this.byId("requestedQty").setValue("");
            },

            // -----------------------------------------
            // Reset Add Item Form
            // -----------------------------------------

            _resetAddItemForm: function () {
                this.byId("materialSelect").setSelectedKey("");
                this.byId("batchNumber").destroyItems();
                this.byId("batchNumber").setSelectedKey("");
                this.byId("availableQty").setNumber("0.000");
                this.byId("requestedQty").setValue("");
            },

            // -----------------------------------------
            // Add / Update Transfer Item
            // -----------------------------------------

    
async onAddItem() {
    var oView = this.getView();

    if (!this._bIsDraft) {
        MessageToast.show("Items can only be added to a draft transfer.");
        return;
    }

    var sMaterialId = oView.byId("materialSelect").getSelectedKey();
    var sBatchNumber = oView.byId("batchNumber").getSelectedKey();
    var nRequestedQty = parseFloat(oView.byId("requestedQty").getValue());

    if (!sMaterialId) {
        MessageToast.show("Please select a material.");
        return;
    }

    if (!sBatchNumber) {
        MessageToast.show("Please select a batch number.");
        return;
    }

    if (!nRequestedQty || nRequestedQty <= 0) {
        MessageToast.show("Please enter a valid requested quantity.");
        return;
    }

    var oAvailableQtyControl = oView.byId("availableQty");
    var nAvailableQty = parseFloat(oAvailableQtyControl.getNumber());

    if (nRequestedQty > nAvailableQty) {
        MessageToast.show("Requested quantity cannot exceed available quantity.");
        return;
    }

    var oItemsBinding = oView.byId("itemsTable").getBinding("items");

    try {
        // Check whether the same material and batch already exist
        var aExistingContexts = await oItemsBinding.requestContexts(0, 1000);

        var bAlreadyAdded = aExistingContexts.some(function (oContext) {
            return (
                oContext.getProperty("material_ID") === sMaterialId &&
                oContext.getProperty("batchNumber") === sBatchNumber
            );
        });

        if (bAlreadyAdded) {
            MessageToast.show("This item has already been added to the transfer.");
            return;
        }

        var oNewItem = oItemsBinding.create({
            material_ID: sMaterialId,
            batchNumber: sBatchNumber,
            requestedQty: nRequestedQty,
            dispatchedQty: 0,
            receivedQty: 0,
            damagedQty: 0
        });

        await oNewItem.created();

        MessageToast.show("Item added successfully.");

        this._resetAddItemForm();
        this._loadTransfer();

    } catch (oError) {
        MessageBox.error(
            oError.message || "Unable to add the transfer item."
        );
    }
},


            // -----------------------------------------
            // Update Delete Button Visibility
            // -----------------------------------------

            onItemsUpdateFinished: function () {
                this._updateItemDeleteButtons();
            },

            _updateItemDeleteButtons: function () {
                var oTable = this.byId("itemsTable");

                if (!oTable) {
                    return;
                }

                oTable.getItems().forEach(function (oItem) {
                    var aCells = oItem.getCells();
                    var oDeleteButton = aCells[5];

                    if (oDeleteButton) {
                        oDeleteButton.setVisible(this._bIsDraft);
                        oDeleteButton.setEnabled(this._bIsDraft);
                    }
                }.bind(this));
            },

            // -----------------------------------------
            // Delete Transfer Item
            // -----------------------------------------

            onDeleteItem: function (oEvent) {
                if (!this._bIsDraft) {
                    MessageBox.warning(
                        "Items cannot be deleted after submission."
                    );
                    return;
                }

                var oContext =
                    oEvent.getSource().getBindingContext();

                if (!oContext) {
                    return;
                }

                var sMaterialID =
                    oContext.getProperty("material_ID");

                var sBatch =
                    oContext.getProperty("batchNumber");

                var sMaterialName =
                    this.formatMaterialName(sMaterialID);

                MessageBox.confirm(
                    "Delete " + sMaterialName +
                    " (Batch: " + sBatch + ") from this transfer?",
                    {
                        title: "Confirm Delete",

                        onClose: function (sAction) {
                            if (sAction !== MessageBox.Action.OK) {
                                return;
                            }

                            if (!this._bIsDraft) {
                                MessageBox.warning(
                                    "This transfer is no longer in DRAFT status."
                                );
                                return;
                            }

                            oContext.delete("$auto")
                                .then(function () {
                                    MessageToast.show(
                                        "Transfer item deleted successfully."
                                    );

                                    this._loadTransfer();

                                }.bind(this))
                                .catch(function (oError) {
                                    MessageBox.error(
                                        "Unable to delete transfer item: " +
                                        oError.message
                                    );
                                });
                        }.bind(this)
                    }
                );
            },

            // -----------------------------------------
            // Submit Transfer
            // -----------------------------------------

            onSubmitTransfer: function () {
                if (!this._bIsDraft) {
                    MessageBox.warning(
                        "This transfer has already been submitted."
                    );
                    return;
                }

                var oItemsBinding =
                    this.byId("itemsTable").getBinding("items");

                if (
                    !oItemsBinding ||
                    oItemsBinding.getLength() === 0
                ) {
                    MessageBox.warning(
                        "Please add at least one item before submitting."
                    );
                    return;
                }

                MessageBox.confirm(
                    "Do you want to submit this transfer for approval?",
                    {
                        title: "Confirm Submission",

                        onClose: function (sAction) {
                            if (sAction !== MessageBox.Action.OK) {
                                return;
                            }

                            this._executeSubmit();

                        }.bind(this)
                    }
                );
            },

            // -----------------------------------------
            // Execute Submit Action
            // -----------------------------------------

            _executeSubmit: function () {
                var oModel =
                    this.getOwnerComponent().getModel();

                var oOperation = oModel.bindContext(
                    "/submitTransfer(...)"
                );

                oOperation.setParameter(
                    "transferID",
                    this._sTransferId
                );

                oOperation.setParameter(
                    "performedBy",
                    "StoreManager"
                );

                oOperation.execute().then(function () {
                    MessageToast.show(
                        "Transfer submitted successfully."
                    );

                    this._loadTransfer();

                }.bind(this)).catch(function (oError) {
                    MessageBox.error(
                        "Unable to submit transfer: " +
                        oError.message
                    );
                });
            },

            // -----------------------------------------
            // Back Navigation
            // -----------------------------------------

            onBack: function () {
                this.getOwnerComponent().getRouter()
                    .navTo("MyTransferRequests");
            }

        }
    );
});
