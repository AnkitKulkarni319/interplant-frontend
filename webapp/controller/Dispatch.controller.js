
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/odata/v4/ODataModel",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (
    Controller,
    ODataModel,
    JSONModel,
    Filter,
    FilterOperator,
    MessageToast,
    MessageBox
) {
    "use strict";

    return Controller.extend(
        "warehouse.warehouseoperator.controller.Dispatch",
        {

            // -----------------------------------------
            // Initialization
            // -----------------------------------------

            onInit: function () {

                this._selectedTransferID = null;
                this._selectedTransfer = null;
                this._selectedItem = null;

                this._plantMap = {};
                this._materialMap = {};
                this._dispatchKeys = {};

                // Mandatory assigned source plant restriction
                this._assignedSourcePlantIDs = [];

                var oDispatchModel = new JSONModel({
                    transfers: [],
                    items: [],
                    selectedVisible: false,
                    sourcePlants: [],
                    destinationPlants: [],
                    selectedSourcePlant: "",
                    selectedDestinationPlant: ""
                });

                this.getView().setModel(
                    oDispatchModel,
                    "dispatch"
                );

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

                this._loadMasterData()
                    .then(function () {
                        return this._loadTransfers();
                    }.bind(this))
                    .catch(function (oError) {

                        MessageBox.error(
                            "Unable to initialize Dispatch page: " +
                            oError.message
                        );
                    });
            },

            // -----------------------------------------
            // Load Plant and Material Master Data
            // -----------------------------------------

            _loadMasterData: function () {

                var oInventoryModel =
                    this.getView().getModel("inventory");

                var that = this;

                return Promise.all([

                    // Load assigned Plants
                    oInventoryModel.bindList("/Plants")
                        .requestContexts(0, 1000)
                        .then(function (aContexts) {

                            that._plantMap = {};

                            var aPlantOptions = [];

                            that._assignedSourcePlantIDs = [];

                            (aContexts || []).forEach(function (oContext) {

                                if (!oContext) {
                                    return;
                                }

                                var oPlant =
                                    oContext.getObject();

                                if (!oPlant || !oPlant.ID) {
                                    return;
                                }

                                var sPlantID =
                                    String(oPlant.ID);

                                var sPlantName =
                                    (oPlant.plantCode || "") +
                                    " - " +
                                    (oPlant.plantName || "");

                                that._plantMap[
                                    sPlantID.toLowerCase()
                                ] = sPlantName;

                                that._assignedSourcePlantIDs.push(
                                    sPlantID
                                );

                                aPlantOptions.push({
                                    ID: sPlantID,
                                    plantName: sPlantName
                                });
                            });

                            console.log(
                                "Assigned source plant IDs:",
                                that._assignedSourcePlantIDs
                            );

                            console.log(
                                "Plant Map:",
                                that._plantMap
                            );

                            var oDispatchModel =
                                that.getView().getModel("dispatch");

                            // Source dropdown contains assigned plants only
                            oDispatchModel.setProperty(
                                "/sourcePlants",
                                aPlantOptions
                            );

                            // Preserve source selection only if still valid
                            var sSelectedSource =
                                oDispatchModel.getProperty(
                                    "/selectedSourcePlant"
                                );

                            var bSourceExists =
                                aPlantOptions.some(function (oPlant) {
                                    return oPlant.ID === sSelectedSource;
                                });

                            if (!bSourceExists) {
                                oDispatchModel.setProperty(
                                    "/selectedSourcePlant",
                                    ""
                                );
                            }

                            // Destination list is populated from transfers
                            oDispatchModel.setProperty(
                                "/destinationPlants",
                                []
                            );

                            if (
                                that._assignedSourcePlantIDs.length === 0
                            ) {
                                oDispatchModel.setProperty(
                                    "/transfers",
                                    []
                                );

                                oDispatchModel.setProperty(
                                    "/destinationPlants",
                                    []
                                );
                            }
                        }),

                    // Load Materials
                    oInventoryModel.bindList("/Materials")
                        .requestContexts(0, 1000)
                        .then(function (aContexts) {

                            that._materialMap = {};

                            (aContexts || []).forEach(function (oContext) {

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
                        })

                ]);
            },

            // -----------------------------------------
            // Refresh Dispatch Page
            // -----------------------------------------

            loadPage: function () {

                this._loadMasterData()
                    .then(function () {
                        return this._loadTransfers();
                    }.bind(this))
                    .catch(function (oError) {

                        MessageBox.error(
                            "Unable to refresh Dispatch page: " +
                            oError.message
                        );
                    });
            },

            // -----------------------------------------
            // Load Transfers Ready for Dispatch
            // -----------------------------------------

            _loadTransfers: function () {

                var oTransferModel =
                    this.getView().getModel();

                if (!oTransferModel) {

                    MessageBox.error(
                        "TransferService model is not available."
                    );

                    return Promise.reject(
                        new Error("TransferService model not found")
                    );
                }

                var aAssignedPlantIDs =
                    this._assignedSourcePlantIDs || [];

                var oDispatchModel =
                    this.getView().getModel("dispatch");

                // Do not request transfers without assigned plants
                if (aAssignedPlantIDs.length === 0) {

                    oDispatchModel.setProperty(
                        "/transfers",
                        []
                    );

                    oDispatchModel.setProperty(
                        "/destinationPlants",
                        []
                    );

                    return Promise.resolve([]);
                }

                // Eligible transfer statuses
                var oStatusFilter = new Filter({
                    filters: [
                        new Filter(
                            "status",
                            FilterOperator.EQ,
                            "PICKING"
                        ),
                        new Filter(
                            "status",
                            FilterOperator.EQ,
                            "PARTIALLY_DISPATCHED"
                        ),
                        new Filter(
                            "status",
                            FilterOperator.EQ,
                            "PARTIALLY_RECEIVED"
                        )
                    ],
                    and: false
                });

                // Mandatory assigned source plant restriction
                var aSourceFilters =
                    aAssignedPlantIDs.map(function (sPlantID) {

                        return new Filter(
                            "sourcePlant_ID",
                            FilterOperator.EQ,
                            sPlantID
                        );
                    });

                var oSourceFilter =
                    new Filter({
                        filters: aSourceFilters,
                        and: false
                    });

                var aFilters = [
                    oStatusFilter,
                    oSourceFilter
                ];

                var that = this;

                return oTransferModel
                    .bindList(
                        "/TransferRequests",
                        undefined,
                        undefined,
                        aFilters
                    )
                    .requestContexts(0, 1000)
                    .then(function (aContexts) {

                        var aPromises =
                            (aContexts || []).map(function (oContext) {

                                if (!oContext) {
                                    return Promise.resolve(null);
                                }

                                return Promise.all([

                                    oContext.requestProperty(
                                        "sourcePlant_ID"
                                    ),

                                    oContext.requestProperty(
                                        "destinationPlant_ID"
                                    ),

                                    oContext.requestProperty(
                                        "sourcePlantName"
                                    ),

                                    oContext.requestProperty(
                                        "destinationPlantName"
                                    )

                                ]).then(function (aValues) {

                                    var oTransfer =
                                        oContext.getObject();

                                    if (!oTransfer) {
                                        return null;
                                    }

                                    return {

                                        ID: oTransfer.ID,

                                        transferNumber:
                                            oTransfer.transferNumber,

                                        sourcePlantID:
                                            aValues[0],

                                        destinationPlantID:
                                            aValues[1],

                                        sourcePlant:
                                            aValues[2] ||
                                            aValues[0],

                                        destinationPlant:
                                            aValues[3] ||
                                            aValues[1],

                                        status:
                                            oTransfer.status
                                    };
                                });
                            });

                        return Promise.all(aPromises);
                    })
                    .then(function (aResults) {

                        var aTransfers =
                            aResults.filter(Boolean);

                        // Additional client-side safety check
                        aTransfers = aTransfers.filter(
                            function (oTransfer) {

                                return aAssignedPlantIDs.indexOf(
                                    String(oTransfer.sourcePlantID)
                                ) !== -1;
                            }
                        );

                        oDispatchModel.setProperty(
                            "/transfers",
                            aTransfers
                        );

                        // -----------------------------------------
                        // Build Destination Dropdown
                        // -----------------------------------------

                        var oDestinationMap = {};

                        aTransfers.forEach(function (oTransfer) {

                            var sDestinationID =
                                oTransfer.destinationPlantID;

                            var sDestinationName =
                                oTransfer.destinationPlant;

                            if (
                                !sDestinationID ||
                                !sDestinationName
                            ) {
                                return;
                            }

                            // Do not include assigned source plants
                            if (
                                aAssignedPlantIDs.indexOf(
                                    String(sDestinationID)
                                ) !== -1
                            ) {
                                return;
                            }

                            if (!oDestinationMap[sDestinationID]) {

                                oDestinationMap[sDestinationID] =
                                    sDestinationName;
                            }
                        });

                        var aDestinationPlants =
                            Object.keys(oDestinationMap).map(
                                function (sID) {

                                    return {
                                        ID: sID,
                                        plantName: oDestinationMap[sID]
                                    };
                                }
                            );

                        oDispatchModel.setProperty(
                            "/destinationPlants",
                            aDestinationPlants
                        );

                        // Preserve destination selection if it still exists
                        var sSelectedDestination =
                            oDispatchModel.getProperty(
                                "/selectedDestinationPlant"
                            );

                        var bDestinationExists =
                            aDestinationPlants.some(function (oPlant) {

                                return oPlant.ID ===
                                    sSelectedDestination;
                            });

                        if (!bDestinationExists) {

                            oDispatchModel.setProperty(
                                "/selectedDestinationPlant",
                                ""
                            );
                        }

                        // Reapply filters to JSONModel table
                        that._applyTransferFilters();

                        console.log(
                            "Transfers ready for dispatch:",
                            aTransfers
                        );

                        console.log(
                            "Available destination plants:",
                            aDestinationPlants
                        );

                        // Clear selected transfer if it is no longer eligible
                        if (
                            that._selectedTransferID &&
                            !aTransfers.some(function (oTransfer) {

                                return oTransfer.ID ===
                                    that._selectedTransferID;
                            })
                        ) {

                            that._selectedTransferID = null;
                            that._selectedTransfer = null;
                            that._selectedItem = null;

                            oDispatchModel.setProperty(
                                "/selectedVisible",
                                false
                            );

                            oDispatchModel.setProperty(
                                "/items",
                                []
                            );
                        }

                        return aTransfers;
                    })
                    .catch(function (oError) {

                        MessageBox.error(
                            "Unable to load transfers: " +
                            oError.message
                        );

                        throw oError;
                    });
            },

            // -----------------------------------------
            // Source Plant Filter
            // -----------------------------------------

            onSourcePlantFilterChange: function (oEvent) {

                var sPlantID =
                    oEvent.getSource().getSelectedKey();

                this.getView()
                    .getModel("dispatch")
                    .setProperty(
                        "/selectedSourcePlant",
                        sPlantID
                    );

                this._applyTransferFilters();
            },

            // -----------------------------------------
            // Destination Plant Filter
            // -----------------------------------------

            onDestinationPlantFilterChange: function (oEvent) {

                var sPlantID =
                    oEvent.getSource().getSelectedKey();

                this.getView()
                    .getModel("dispatch")
                    .setProperty(
                        "/selectedDestinationPlant",
                        sPlantID
                    );

                this._applyTransferFilters();
            },

            // -----------------------------------------
            // Apply Transfer Filters
            // -----------------------------------------

            _applyTransferFilters: function () {

                var oModel =
                    this.getView().getModel("dispatch");

                if (!oModel) {
                    return;
                }

                var sSourcePlant =
                    oModel.getProperty("/selectedSourcePlant");

                var sDestinationPlant =
                    oModel.getProperty("/selectedDestinationPlant");

                var aFilters = [];

                if (sSourcePlant) {

                    aFilters.push(
                        new Filter(
                            "sourcePlantID",
                            FilterOperator.EQ,
                            sSourcePlant
                        )
                    );
                }

                if (sDestinationPlant) {

                    aFilters.push(
                        new Filter(
                            "destinationPlantID",
                            FilterOperator.EQ,
                            sDestinationPlant
                        )
                    );
                }

                var oTable =
                    this.byId("dispatchTransferTable");

                if (oTable) {

                    var oBinding =
                        oTable.getBinding("items");

                    if (oBinding) {
                        oBinding.filter(aFilters);
                    }
                }
            },

            // -----------------------------------------
            // Reset Plant Filters
            // -----------------------------------------

            onResetFilters: function () {

                var oModel =
                    this.getView().getModel("dispatch");

                oModel.setProperty(
                    "/selectedSourcePlant",
                    ""
                );

                oModel.setProperty(
                    "/selectedDestinationPlant",
                    ""
                );

                this.byId("sourcePlantFilter")
                    .setSelectedKey("");

                this.byId("destinationPlantFilter")
                    .setSelectedKey("");

                this._applyTransferFilters();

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
                    oSelectedItem.getBindingContext("dispatch");

                if (!oContext) {
                    return;
                }

                var oTransfer =
                    oContext.getObject();

                if (!oTransfer) {
                    return;
                }

                this._selectedTransferID =
                    oTransfer.ID;

                this._selectedTransfer =
                    oTransfer;

                this._selectedItem = null;

                this.getView()
                    .getModel("dispatch")
                    .setProperty(
                        "/selectedVisible",
                        true
                    );

                this.byId("dispatchQty").setValue("");
                this.byId("dispatchReason").setValue("");
                this.byId("expectedDate").setValue("");

                MessageToast.show(
                    "Selected transfer: " +
                    oTransfer.transferNumber
                );

                this._loadTransferItems();
            },

            // -----------------------------------------
            // Load Items of Selected Transfer
            // -----------------------------------------

            _loadTransferItems: function () {

                if (!this._selectedTransferID) {
                    return Promise.resolve();
                }

                var oTransferModel =
                    this.getView().getModel();

                var that = this;

                var oFilter = new Filter(
                    "transfer_ID",
                    FilterOperator.EQ,
                    this._selectedTransferID
                );

                return oTransferModel
                    .bindList(
                        "/TransferItems",
                        undefined,
                        undefined,
                        [oFilter]
                    )
                    .requestContexts(0, 1000)
                    .then(function (aContexts) {

                        var aItems = [];

                        (aContexts || []).forEach(function (oContext) {

                            if (!oContext) {
                                return;
                            }

                            var oItem =
                                oContext.getObject();

                            if (!oItem) {
                                return;
                            }

                            var nRequested =
                                Number(oItem.requestedQty || 0);

                            var nDispatched =
                                Number(oItem.dispatchedQty || 0);

                            var nRemaining =
                                nRequested - nDispatched;

                            if (nRemaining <= 0) {
                                return;
                            }

                            var sMaterial =
                                that._materialMap[
                                    oItem.material_ID
                                ] ||
                                oItem.material_ID;

                            aItems.push({

                                ID: oItem.ID,

                                material_ID:
                                    oItem.material_ID,

                                material:
                                    sMaterial,

                                batchNumber:
                                    oItem.batchNumber || "",

                                requestedQty:
                                    nRequested,

                                dispatchedQty:
                                    nDispatched,

                                remainingQty:
                                    nRemaining,

                                itemLabel:
                                    sMaterial +
                                    " | Batch: " +
                                    (oItem.batchNumber || "-") +
                                    " | Remaining: " +
                                    nRemaining
                            });
                        });

                        that.getView()
                            .getModel("dispatch")
                            .setProperty(
                                "/items",
                                aItems
                            );

                        var oSelect =
                            that.byId("dispatchItemSelect");

                        if (aItems.length > 0) {

                            oSelect.setSelectedKey(
                                aItems[0].ID
                            );

                            that._updateSelectedItem(
                                aItems[0].ID
                            );

                        } else {

                            that._selectedItem = null;

                            oSelect.setSelectedKey("");

                            MessageToast.show(
                                "No items are remaining for dispatch."
                            );
                        }

                        console.log(
                            "Dispatch items:",
                            aItems
                        );
                    })
                    .catch(function (oError) {

                        MessageBox.error(
                            "Unable to load transfer items: " +
                            oError.message
                        );
                    });
            },

            // -----------------------------------------
            // Select Dispatch Item
            // -----------------------------------------

            onDispatchItemChange: function (oEvent) {

                var oSelectedItem =
                    oEvent.getParameter("selectedItem");

                var sItemID =
                    oSelectedItem
                        ? oSelectedItem.getKey()
                        : "";

                this._updateSelectedItem(sItemID);

                this.byId("dispatchQty").setValue("");
            },

            _updateSelectedItem: function (sItemID) {

                var aItems =
                    this.getView()
                        .getModel("dispatch")
                        .getProperty("/items") || [];

                this._selectedItem = null;

                aItems.forEach(function (oItem) {

                    if (oItem.ID === sItemID) {
                        this._selectedItem = oItem;
                    }

                }.bind(this));
            },

            // -----------------------------------------
            // Generate Idempotency Key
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
            // Dispatch Transfer Item
            // -----------------------------------------

            onDispatch: function () {

                if (!this._selectedTransferID) {

                    MessageBox.warning(
                        "Please select a transfer."
                    );

                    return;
                }

                if (!this._selectedItem) {

                    MessageBox.warning(
                        "Please select a transfer item."
                    );

                    return;
                }

                var nQuantity =
                    Number(this.byId("dispatchQty").getValue());

                var nRemaining =
                    this._selectedItem.remainingQty;

                var sReason =
                    this.byId("dispatchReason")
                        .getValue()
                        .trim();

                var sExpectedDate =
                    this.byId("expectedDate").getValue();

                if (
                    !isFinite(nQuantity) ||
                    nQuantity <= 0
                ) {

                    MessageBox.warning(
                        "Please enter a valid dispatch quantity."
                    );

                    return;
                }

                if (nQuantity > nRemaining) {

                    MessageBox.warning(
                        "Dispatch quantity cannot exceed the remaining quantity: " +
                        nRemaining
                    );

                    return;
                }

                // Partial dispatch validation
                if (nQuantity < nRemaining) {

                    if (!sReason) {

                        MessageBox.warning(
                            "Reason is required for partial dispatch."
                        );

                        return;
                    }

                    if (!sExpectedDate) {

                        MessageBox.warning(
                            "Expected arrival date is required for partial dispatch."
                        );

                        return;
                    }
                }

                var oTransferModel =
                    this.getView().getModel();

                var sItemID =
                    this._selectedItem.ID;

                var sKey =
                    this._selectedTransferID +
                    "|" +
                    sItemID +
                    "|" +
                    nQuantity;

                if (!this._dispatchKeys[sKey]) {

                    this._dispatchKeys[sKey] =
                        this._createIdempotencyKey();
                }

                var sIdempotencyKey =
                    this._dispatchKeys[sKey];

                var oAction =
                    oTransferModel.bindContext(
                        "/dispatchTransfer(...)"
                    );

                oAction.setParameter(
                    "transferID",
                    this._selectedTransferID
                );

                oAction.setParameter(
                    "itemID",
                    sItemID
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
                    "reason",
                    sReason
                );

                oAction.setParameter(
                    "expectedDate",
                    sExpectedDate
                );

                oAction.setParameter(
                    "idempotencyKey",
                    sIdempotencyKey
                );

                var that = this;

                var oDispatchButton =
                    this.byId("dispatchButton");

                if (oDispatchButton) {
                    oDispatchButton.setEnabled(false);
                }

                oAction.execute()
                    .then(function () {

                        delete that._dispatchKeys[sKey];

                        MessageToast.show(
                            "Dispatch completed successfully."
                        );

                        that.byId("dispatchQty").setValue("");
                        that.byId("dispatchReason").setValue("");
                        that.byId("expectedDate").setValue("");

                        return that._loadTransfers();

                    })
                    .then(function () {

                        if (that._selectedTransferID) {
                            return that._loadTransferItems();
                        }

                        return Promise.resolve();
                    })
                    .catch(function (oError) {

                        MessageBox.error(
                            "Dispatch failed: " +
                            oError.message
                        );
                    })
                    .finally(function () {

                        if (oDispatchButton) {
                            oDispatchButton.setEnabled(true);
                        }
                    });
            }

        }
    );
});
