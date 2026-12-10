
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/Item",
    "sap/ui/model/odata/v4/ODataModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (
    Controller,
    Item,
    ODataModel,
    Filter,
    FilterOperator,
    MessageToast,
    MessageBox
) {
    "use strict";

    return Controller.extend(
        "warehouse.warehouseoperator.controller.Picking",
        {

            // -----------------------------------------
            // Initialization
            // -----------------------------------------

            onInit: function () {

                this._reservationMap = {};
                this._selectedTransferID = null;
                this._selectedSourcePlantID = null;
                this._selectedSourceStorageLocationID = null;
                this._selectedTransfer = null;

                this._plantMap = {};
                this._materialMap = {};
                this._stockMap = {};
                this._plantStockMap = {};

                this._reservationKeys = {};
                this._reservedItems = {};

                this._assignedSourcePlantIDs = [];

                var oInventoryModel =
                    this.getView().getModel("inventory");

                if (!oInventoryModel) {

                    oInventoryModel = new ODataModel({
                        serviceUrl: "/odata/v4/inventory/",
                        synchronizationMode: "None",
                        operationMode: "Server",
                        autoExpandSelect: true
                    });

                    this.getView().setModel(
                        oInventoryModel,
                        "inventory"
                    );
                }

                this._loadApprovedTransfers();
                this._loadMasterData();
                this._loadReservations();
            },

            onNavBack: function () {
                window.history.back();
            },

            // -----------------------------------------
            // Refresh
            // -----------------------------------------

            onRefresh: function () {

                this._loadApprovedTransfers();
                this._loadMasterData();
                this._loadReservations();

                MessageToast.show("Data refreshed");
            },

            // -----------------------------------------
            // Approved Transfer Filters
            // -----------------------------------------

            _loadApprovedTransfers: function () {

                this._applyTransferFilters();
            },

            _applyTransferFilters: function () {

                var oTable =
                    this.byId("pickingTransferTable");

                if (!oTable) {
                    console.error("pickingTransferTable not found");
                    return;
                }

                var oBinding =
                    oTable.getBinding("items");

                if (!oBinding) {
                    console.warn(
                        "Transfer table binding is not available yet"
                    );
                    return;
                }

                var aAssignedPlantIDs =
                    this._assignedSourcePlantIDs || [];

                // Keep table empty until assigned plants are loaded
                if (aAssignedPlantIDs.length === 0) {

                    oBinding.filter(
                        new Filter(
                            "ID",
                            FilterOperator.EQ,
                            "00000000-0000-0000-0000-000000000000"
                        )
                    );

                    return;
                }

                var aFilters = [
                    new Filter(
                        "status",
                        FilterOperator.EQ,
                        "APPROVED"
                    )
                ];

                // Mandatory source plant restriction
                var aSourceFilters =
                    aAssignedPlantIDs.map(function (sPlantID) {

                        return new Filter(
                            "sourcePlant_ID",
                            FilterOperator.EQ,
                            sPlantID
                        );
                    });

                aFilters.push(
                    new Filter({
                        filters: aSourceFilters,
                        and: false
                    })
                );

                // Optional source filter
                var oSourceSelect =
                    this.byId("sourcePlantFilter");

                var sSelectedSource =
                    oSourceSelect
                        ? oSourceSelect.getSelectedKey()
                        : "";

                if (sSelectedSource) {

                    aFilters.push(
                        new Filter(
                            "sourcePlant_ID",
                            FilterOperator.EQ,
                            sSelectedSource
                        )
                    );
                }

                // Optional destination filter
                var oDestinationSelect =
                    this.byId("destinationPlantFilter");

                var sSelectedDestination =
                    oDestinationSelect
                        ? oDestinationSelect.getSelectedKey()
                        : "";

                if (sSelectedDestination) {

                    aFilters.push(
                        new Filter(
                            "destinationPlant_ID",
                            FilterOperator.EQ,
                            sSelectedDestination
                        )
                    );
                }

                oBinding.filter(aFilters);
            },

            onFilterChange: function () {

                this._applyTransferFilters();
            },

            onResetFilters: function () {

                this.byId("sourcePlantFilter")
                    .setSelectedKey("");

                this.byId("destinationPlantFilter")
                    .setSelectedKey("");

                this._applyTransferFilters();

                MessageToast.show("Filters reset");
            },

            // -----------------------------------------
            // Load Master Data
            // -----------------------------------------

            _loadMasterData: function () {

                var oInventoryModel =
                    this.getView().getModel("inventory");

                var that = this;

                // Load assigned Plants
                oInventoryModel.bindList("/Plants")
                    .requestContexts(0, 1000)
                    .then(function (aContexts) {

                        that._plantMap = {};

                        aContexts.forEach(function (oContext) {

                            if (!oContext) {
                                return;
                            }

                            var oPlant =
                                oContext.getObject();

                            if (!oPlant || !oPlant.ID) {
                                return;
                            }

                            var sPlantName =
                                (oPlant.plantCode || "") +
                                " - " +
                                (oPlant.plantName || "");

                            that._plantMap[
                                String(oPlant.ID).toLowerCase()
                            ] = sPlantName;
                        });

                        // Assigned plants are returned by the restricted endpoint
                        that._assignedSourcePlantIDs =
                            aContexts.map(function (oContext) {

                                if (!oContext) {
                                    return null;
                                }

                                var oPlant =
                                    oContext.getObject();

                                return oPlant && oPlant.ID;

                            }).filter(Boolean);

                        console.log(
                            "Assigned source plant IDs:",
                            that._assignedSourcePlantIDs
                        );

                        console.log(
                            "Plant Map:",
                            that._plantMap
                        );

                        // Source dropdown
                        that._populatePlantFilters(aContexts);

                        // Destination dropdown
                        that._loadDestinationPlantFilter();

                        // Apply mandatory assigned plant restriction
                        that._applyTransferFilters();

                        that._updateTransferPlantNames();
                        that._updateDisplayedNames();

                    })
                    .catch(function (oError) {

                        that._assignedSourcePlantIDs = [];

                        that._applyTransferFilters();

                        MessageBox.error(
                            "Unable to load plants: " +
                            oError.message
                        );
                    });

                // Load Materials
                oInventoryModel.bindList("/Materials")
                    .requestContexts(0, 1000)
                    .then(function (aContexts) {

                        that._materialMap = {};

                        aContexts.forEach(function (oContext) {

                            if (!oContext) {
                                return;
                            }

                            var oMaterial =
                                oContext.getObject();

                            if (!oMaterial || !oMaterial.ID) {
                                return;
                            }

                            that._materialMap[oMaterial.ID] =
                                oMaterial.materialCode ||
                                oMaterial.code ||
                                oMaterial.ID;
                        });

                        that._updateDisplayedNames();

                    })
                    .catch(function (oError) {

                        MessageBox.error(
                            "Unable to load materials: " +
                            oError.message
                        );
                    });

                // Load Stock Balances
                oInventoryModel.bindList("/StockBalances")
                    .requestContexts(0, 1000)
                    .then(function (aContexts) {

                        that._stockMap = {};

                        aContexts.forEach(function (oContext) {

                            if (!oContext) {
                                return;
                            }

                            var oStock =
                                oContext.getObject();

                            if (!oStock) {
                                return;
                            }

                            var sKey =
                                oStock.material_ID + "|" +
                                oStock.batchNumber + "|" +
                                oStock.plant_ID + "|" +
                                oStock.storageLocation_ID;

                            var nAvailable =
                                Number(oStock.unrestrictedQty || 0) -
                                Number(oStock.reservedQty || 0);

                            that._stockMap[sKey] =
                                (that._stockMap[sKey] || 0) +
                                nAvailable;
                        });

                        that._updateDisplayedNames();

                    })
                    .catch(function (oError) {

                        MessageBox.error(
                            "Unable to load stock balances: " +
                            oError.message
                        );
                    });
            },

            // -----------------------------------------
            // Populate Source Plant Dropdown
            // -----------------------------------------

            _populatePlantFilters: function (aContexts) {

                var oSourceSelect =
                    this.byId("sourcePlantFilter");

                var oDestinationSelect =
                    this.byId("destinationPlantFilter");

                if (!oSourceSelect || !oDestinationSelect) {
                    return;
                }

                var sPreviousSource =
                    oSourceSelect.getSelectedKey();

                oSourceSelect.removeAllItems();

                oSourceSelect.addItem(
                    new Item({
                        key: "",
                        text: "All Source Plants"
                    })
                );

                // Only assigned plants can be source plants
                (aContexts || []).forEach(function (oContext) {

                    if (!oContext) {
                        return;
                    }

                    var oPlant =
                        oContext.getObject();

                    if (!oPlant || !oPlant.ID) {
                        return;
                    }

                    var sPlantName =
                        (oPlant.plantCode || "") +
                        " - " +
                        (oPlant.plantName || "");

                    oSourceSelect.addItem(
                        new Item({
                            key: oPlant.ID,
                            text: sPlantName
                        })
                    );
                });

                oSourceSelect.setSelectedKey(sPreviousSource);

                // Destination dropdown is populated separately
            },

            // -----------------------------------------
            // Populate Destination Plant Dropdown
            // -----------------------------------------

            _loadDestinationPlantFilter: function () {

                var oTransferModel =
                    this.getView().getModel();

                var oDestinationSelect =
                    this.byId("destinationPlantFilter");

                var aAssignedPlantIDs =
                    this._assignedSourcePlantIDs || [];

                if (
                    !oTransferModel ||
                    !oDestinationSelect ||
                    aAssignedPlantIDs.length === 0
                ) {
                    return;
                }

                var aSourceFilters =
                    aAssignedPlantIDs.map(function (sPlantID) {

                        return new Filter(
                            "sourcePlant_ID",
                            FilterOperator.EQ,
                            sPlantID
                        );
                    });

                var aFilters = [
                    new Filter(
                        "status",
                        FilterOperator.EQ,
                        "APPROVED"
                    ),
                    new Filter({
                        filters: aSourceFilters,
                        and: false
                    })
                ];

                var oBinding =
                    oTransferModel.bindList(
                        "/TransferRequests",
                        undefined,
                        undefined,
                        aFilters
                    );

                var that = this;

                oBinding.requestContexts(0, 1000)
                    .then(function (aContexts) {

                        var mDestinations = {};

                        var aPromises =
                            aContexts.map(function (oContext) {

                                if (!oContext) {
                                    return Promise.resolve();
                                }

                                return Promise.all([

                                    oContext.requestProperty(
                                        "destinationPlant_ID"
                                    ),

                                    oContext.requestProperty(
                                        "destinationPlantName"
                                    )

                                ]).then(function (aValues) {

                                    var sDestinationID =
                                        aValues[0];

                                    var sDestinationName =
                                        aValues[1];

                                    if (
                                        !sDestinationID ||
                                        aAssignedPlantIDs.indexOf(
                                            sDestinationID
                                        ) !== -1
                                    ) {
                                        return;
                                    }

                                    if (!mDestinations[sDestinationID]) {

                                        mDestinations[sDestinationID] = {
                                            ID: sDestinationID,
                                            name:
                                                sDestinationName ||
                                                sDestinationID
                                        };
                                    }
                                });
                            });

                        return Promise.all(aPromises).then(function () {

                            var sPreviousKey =
                                oDestinationSelect.getSelectedKey();

                            oDestinationSelect.removeAllItems();

                            oDestinationSelect.addItem(
                                new Item({
                                    key: "",
                                    text: "All Destination Plants"
                                })
                            );

                            Object.keys(mDestinations).forEach(
                                function (sID) {

                                    var oDestination =
                                        mDestinations[sID];

                                    oDestinationSelect.addItem(
                                        new Item({
                                            key: oDestination.ID,
                                            text: oDestination.name
                                        })
                                    );
                                }
                            );

                            // Preserve selection only if it still exists
                            var bSelectionExists =
                                Object.keys(mDestinations).some(
                                    function (sID) {
                                        return sID === sPreviousKey;
                                    }
                                );

                            oDestinationSelect.setSelectedKey(
                                bSelectionExists ? sPreviousKey : ""
                            );

                            that._applyTransferFilters();
                        });
                    })
                    .catch(function (oError) {

                        console.error(
                            "Unable to load destination plants:",
                            oError
                        );
                    });
            },

            // -----------------------------------------
            // Load Reservations
            // -----------------------------------------

            _loadReservations: function () {

                var oTransferModel =
                    this.getView().getModel();

                if (!oTransferModel) {
                    return Promise.resolve();
                }

                var that = this;

                return oTransferModel.bindList("/Reservations")
                    .requestContexts(0, 1000)
                    .then(function (aContexts) {

                        that._reservedItems = {};
                        that._reservationMap = {};

                        aContexts.forEach(function (oContext) {

                            if (!oContext) {
                                return;
                            }

                            var oReservation =
                                oContext.getObject();

                            if (!oReservation) {
                                return;
                            }

                            var sStatus =
                                oReservation.status;

                            var bActive =
                                sStatus === "ACTIVE" ||
                                sStatus === "PARTIALLY_RELEASED";

                            if (
                                bActive &&
                                oReservation.transferItem_ID
                            ) {

                                var nRemaining =
                                    Number(oReservation.reservedQty || 0) -
                                    Number(oReservation.releasedQty || 0) -
                                    Number(oReservation.consumedQty || 0);

                                if (nRemaining > 0) {

                                    var sItemID =
                                        oReservation.transferItem_ID;

                                    that._reservedItems[sItemID] = true;

                                    that._reservationMap[sItemID] = {
                                        ID: oReservation.ID,
                                        remainingQty: nRemaining,
                                        status: oReservation.status
                                    };
                                }
                            }
                        });

                        console.log(
                            "Loaded reserved transfer items:",
                            that._reservedItems
                        );

                        that._updateDisplayedNames();

                    })
                    .catch(function (oError) {

                        MessageBox.error(
                            "Unable to load reservations: " +
                            oError.message
                        );
                    });
            },

            // -----------------------------------------
            // Formatters
            // -----------------------------------------

            formatPlant: function (sPlantID) {

                if (!sPlantID) {
                    return "";
                }

                var sKey =
                    String(sPlantID).toLowerCase();

                return this._plantMap[sKey] || sPlantID;
            },

            formatMaterial: function (sMaterialID) {

                return this._materialMap[sMaterialID] ||
                    sMaterialID ||
                    "";
            },

            // -----------------------------------------
            // Update Transfer Plant Names
            // -----------------------------------------

            _updateTransferPlantNames: function () {

                var oTable =
                    this.byId("pickingTransferTable");

                if (!oTable) {
                    return;
                }

                oTable.getItems().forEach(function (oRow) {

                    var oContext =
                        oRow.getBindingContext();

                    if (!oContext) {
                        return;
                    }

                    var aCells =
                        oRow.getCells();

                    Promise.all([

                        oContext.requestProperty("sourcePlantName"),

                        oContext.requestProperty("destinationPlantName")

                    ]).then(function (aNames) {

                        if (aCells[1]) {
                            aCells[1].setText(aNames[0] || "");
                        }

                        if (aCells[2]) {
                            aCells[2].setText(aNames[1] || "");
                        }

                    }).catch(function (oError) {

                        console.error(
                            "Unable to load transfer plant names:",
                            oError
                        );
                    });
                });
            },

            // -----------------------------------------
            // Get Available Stock
            // -----------------------------------------

            _getAvailableStock: function (oItem) {

                if (!this._selectedTransfer || !oItem) {
                    return 0;
                }

                var sSourcePlantID =
                    this._selectedTransfer.sourcePlant_ID;

                if (
                    !sSourcePlantID ||
                    !oItem.material_ID
                ) {
                    return 0;
                }

                var nAvailable = 0;

                var sPrefix =
                    oItem.material_ID + "|" +
                    oItem.batchNumber + "|" +
                    sSourcePlantID + "|";

                Object.keys(this._stockMap).forEach(function (sKey) {

                    if (sKey.indexOf(sPrefix) === 0) {

                        nAvailable += Number(
                            this._stockMap[sKey] || 0
                        );
                    }

                }.bind(this));

                return nAvailable;
            },

            // -----------------------------------------
            // Update Displayed Names and Stock
            // -----------------------------------------

            _updateDisplayedNames: function () {

                this._updateTransferPlantNames();

                var oTable =
                    this.byId("pickingItemsTable");

                if (!oTable || !this._selectedTransfer) {
                    return;
                }

                var that = this;

                var aItems =
                    oTable.getItems();

                aItems.forEach(function (oRow) {

                    var oContext =
                        oRow.getBindingContext();

                    if (!oContext) {
                        return;
                    }

                    var oItem =
                        oContext.getObject();

                    if (!oItem || !oItem.material_ID) {
                        return;
                    }

                    var aCells =
                        oRow.getCells();

                    if (aCells[0]) {

                        aCells[0].setText(
                            that._materialMap[oItem.material_ID] ||
                            oItem.material_ID
                        );
                    }

                    if (aCells[1]) {

                        aCells[1].setText(
                            oItem.batchNumber || ""
                        );
                    }

                    if (aCells[2]) {

                        aCells[2].setText(
                            String(oItem.requestedQty || 0)
                        );
                    }

                    var nAvailable =
                        that._getAvailableStock(oItem);

                    if (aCells[3]) {

                        aCells[3].setText(
                            String(nAvailable)
                        );
                    }

                    var bAlreadyReserved =
                        !!that._reservedItems[oItem.ID];

                    var nRequested =
                        Number(oItem.requestedQty || 0);

                    var bAvailable =
                        nAvailable >= nRequested;

                    if (aCells[4]) {

                        if (bAlreadyReserved) {

                            aCells[4].setText("Reserved");
                            aCells[4].setState("Success");

                        } else {

                            aCells[4].setText(
                                bAvailable
                                    ? "Available"
                                    : "Insufficient Stock"
                            );

                            aCells[4].setState(
                                bAvailable
                                    ? "Success"
                                    : "Error"
                            );
                        }
                    }

                    if (aCells[5]) {

                        var aButtons =
                            aCells[5].getItems();

                        var oReserveButton =
                            aButtons[0];

                        var oReleaseButton =
                            aButtons[1];

                        var oReservation =
                            that._reservationMap[oItem.ID];

                        if (bAlreadyReserved && oReservation) {

                            oReserveButton.setVisible(false);
                            oReserveButton.setEnabled(false);

                            oReleaseButton.setVisible(true);

                            oReleaseButton.setEnabled(
                                that._selectedTransfer.status === "APPROVED" &&
                                oReservation.remainingQty > 0
                            );

                        } else {

                            oReserveButton.setVisible(true);

                            oReserveButton.setEnabled(
                                bAvailable &&
                                nRequested > 0
                            );

                            oReleaseButton.setVisible(false);
                            oReleaseButton.setEnabled(false);
                        }
                    }
                });
            },

            // -----------------------------------------
            // Table Update Events
            // -----------------------------------------

            onTransfersUpdateFinished: function () {

                this._updateTransferPlantNames();
                this._updateDisplayedNames();
            },

            onItemsUpdateFinished: function () {

                this._updateDisplayedNames();
            },

            // -----------------------------------------
            // Select Transfer
            // -----------------------------------------

            onTransferSelect: function (oEvent) {

                var oSelectedItem =
                    oEvent.getParameter("listItem");

                if (!oSelectedItem) {
                    return;
                }

                var oContext =
                    oSelectedItem.getBindingContext();

                var that = this;

                Promise.all([

                    oContext.requestProperty(
                        "sourceStorageLocation_ID"
                    ),

                    oContext.requestProperty(
                        "sourcePlant_ID"
                    ),

                    oContext.requestProperty(
                        "destinationPlant_ID"
                    )

                ]).then(function (aValues) {

                    var oTransfer =
                        oContext.getObject();

                    that._selectedTransfer =
                        Object.assign({}, oTransfer, {
                            sourceStorageLocation_ID: aValues[0],
                            sourcePlant_ID: aValues[1],
                            destinationPlant_ID: aValues[2]
                        });

                    that._selectedTransferID =
                        oTransfer.ID;

                    that._selectedSourcePlantID =
                        that._selectedTransfer.sourcePlant_ID;

                    that._selectedSourceStorageLocationID =
                        that._selectedTransfer.sourceStorageLocation_ID;

                    console.log(
                        "Selected Transfer:",
                        that._selectedTransfer
                    );

                    that.byId("pickingItemsTable")
                        .setBindingContext(oContext);

                    that.byId("startPickingButton")
                        .setEnabled(true);

                    MessageToast.show(
                        "Selected transfer: " +
                        oTransfer.transferNumber
                    );

                    that._updateDisplayedNames();
                    that._loadReservations();

                }).catch(function (oError) {

                    MessageBox.error(
                        "Unable to load transfer source details: " +
                        oError.message
                    );
                });
            },

            // -----------------------------------------
            // Idempotency Key
            // -----------------------------------------

            _createIdempotencyKey: function () {

                return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx"
                    .replace(/[xy]/g, function (c) {

                        var r = Math.random() * 16 | 0;

                        var v = c === "x"
                            ? r
                            : (r & 3 | 8);

                        return v.toString(16);
                    });
            },

            // -----------------------------------------
            // Reserve Item
            // -----------------------------------------

            onReserveItem: function (oEvent) {

                if (!this._selectedTransferID) {

                    MessageBox.warning(
                        "Please select an approved transfer."
                    );

                    return;
                }

                var oItemContext =
                    oEvent.getSource().getBindingContext();

                if (!oItemContext) {

                    MessageBox.error(
                        "Unable to identify the selected transfer item."
                    );

                    return;
                }

                var oItem =
                    oItemContext.getObject();

                if (!oItem || !oItem.ID) {

                    MessageBox.error(
                        "Transfer item ID is missing."
                    );

                    return;
                }

                if (this._reservedItems[oItem.ID]) {

                    MessageToast.show(
                        "This item is already reserved."
                    );

                    this._updateDisplayedNames();

                    return;
                }

                var nAvailable =
                    this._getAvailableStock(oItem);

                var nRequested =
                    Number(oItem.requestedQty || 0);

                if (nAvailable < nRequested) {

                    MessageBox.warning(
                        "Cannot reserve. Available stock is insufficient at the selected source plant."
                    );

                    return;
                }

                var sItemID =
                    oItem.ID;

                var sKey =
                    this._selectedTransferID + "|" + sItemID;

                if (!this._reservationKeys[sKey]) {

                    this._reservationKeys[sKey] =
                        this._createIdempotencyKey();
                }

                var oButton =
                    oEvent.getSource();

                oButton.setEnabled(false);

                var oTransferModel =
                    this.getView().getModel();

                var oAction =
                    oTransferModel.bindContext("/reserve(...)");

                oAction.setParameter(
                    "transferID",
                    this._selectedTransferID
                );

                oAction.setParameter(
                    "itemID",
                    sItemID
                );

                oAction.setParameter(
                    "performedBy",
                    "WarehouseOperator"
                );

                oAction.setParameter(
                    "idempotencyKey",
                    this._reservationKeys[sKey]
                );

                oAction.execute()
                    .then(function () {

                        MessageToast.show(
                            "Reservation completed successfully."
                        );

                        this._loadMasterData();
                        this._loadReservations();

                    }.bind(this))
                    .catch(function (oError) {

                        oButton.setEnabled(true);

                        MessageBox.error(
                            "Reservation failed: " +
                            oError.message
                        );
                    });
            },

            // -----------------------------------------
            // Release Reservation
            // -----------------------------------------

            onReleaseReservation: function (oEvent) {

                if (!this._selectedTransferID) {

                    MessageBox.warning(
                        "Please select an approved transfer."
                    );

                    return;
                }

                if (
                    !this._selectedTransfer ||
                    this._selectedTransfer.status !== "APPROVED"
                ) {

                    MessageBox.warning(
                        "Reservation can only be released before picking starts."
                    );

                    return;
                }

                var oItemContext =
                    oEvent.getSource().getBindingContext();

                if (!oItemContext) {

                    MessageBox.error(
                        "Unable to identify the transfer item."
                    );

                    return;
                }

                var oItem =
                    oItemContext.getObject();

                var oReservation =
                    this._reservationMap[oItem.ID];

                if (!oReservation || !oReservation.ID) {

                    MessageBox.error(
                        "Active reservation not found for this item."
                    );

                    return;
                }

                var nQuantity =
                    Number(oReservation.remainingQty);

                if (nQuantity <= 0) {

                    MessageToast.show(
                        "No remaining reserved quantity to release."
                    );

                    return;
                }

                var that = this;

                MessageBox.confirm(
                    "Release " + nQuantity +
                    " units of the reservation for " +
                    (oItem.batchNumber || oItem.ID) + "?",

                    {
                        title: "Confirm Reservation Release",

                        onClose: function (sAction) {

                            if (sAction !== MessageBox.Action.OK) {
                                return;
                            }

                            var oButton =
                                oEvent.getSource();

                            oButton.setEnabled(false);

                            var oInventoryModel =
                                that.getView().getModel("inventory");

                            var oAction =
                                oInventoryModel.bindContext(
                                    "/releaseReservation(...)"
                                );

                            oAction.setParameter(
                                "reservationID",
                                oReservation.ID
                            );

                            oAction.setParameter(
                                "quantity",
                                nQuantity
                            );

                            oAction.setParameter(
                                "performedBy",
                                "WarehouseOperator"
                            );

                            oAction.setParameter(
                                "idempotencyKey",
                                that._createIdempotencyKey()
                            );

                            oAction.execute()
                                .then(function () {

                                    MessageToast.show(
                                        "Reservation released successfully."
                                    );

                                    that._loadMasterData();
                                    that._loadReservations();

                                })
                                .catch(function (oError) {

                                    oButton.setEnabled(true);

                                    MessageBox.error(
                                        "Unable to release reservation: " +
                                        oError.message
                                    );
                                });
                        }
                    }
                );
            },

            // -----------------------------------------
            // Start Picking
            // -----------------------------------------

            onStartPicking: function () {

                if (!this._selectedTransferID) {

                    MessageBox.warning(
                        "Please select an approved transfer."
                    );

                    return;
                }

                var oTransferModel =
                    this.getView().getModel();

                var oAction =
                    oTransferModel.bindContext(
                        "/startPicking(...)"
                    );

                oAction.setParameter(
                    "transferID",
                    this._selectedTransferID
                );

                oAction.setParameter(
                    "performedBy",
                    "WarehouseOperator"
                );

                oAction.execute()
                    .then(function () {

                        MessageToast.show(
                            "Picking started successfully."
                        );

                        this._loadApprovedTransfers();

                    }.bind(this))
                    .catch(function (oError) {

                        MessageBox.error(
                            "Unable to start picking: " +
                            oError.message
                        );
                    });
            }

        }
    );
});
