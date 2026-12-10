
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/Item",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (
    Controller,
    Filter,
    FilterOperator,
    Item,
    MessageBox,
    MessageToast
) {
    "use strict";

    return Controller.extend(
        "interplant.stock.storemanager.storemanager.controller.TransferTracking",
        {

            onInit: function () {
                this._plantMap = {};
                this._locationMap = {};
                this._assignedPlantIDs = [];
                this._masterDataLoaded = false;

                this._loadMasterData();
            },

            _readEntitySet: function (sPath, aFields) {
                var oModel = this.getOwnerComponent().getModel("inventory");

                if (!oModel) {
                    throw new Error(
                        "Inventory model is not available. Check manifest.json."
                    );
                }

                var oBinding = oModel.bindList(
                    sPath,
                    undefined,
                    undefined,
                    undefined,
                    { $select: aFields }
                );

                return oBinding.requestContexts(0, 1000).then(
                    function (aContexts) {
                        return aContexts.map(function (oContext) {
                            return oContext.getObject();
                        });
                    }
                );
            },

            _loadMasterData: function () {
                var that = this;

                Promise.all([
                    this._readEntitySet(
                        "/Plants",
                        ["ID", "plantCode", "plantName"]
                    ),
                    this._readEntitySet(
                        "/DestinationPlants",
                        ["ID", "plantCode", "plantName"]
                    ),
                    this._readEntitySet(
                        "/StorageLocations",
                        ["ID", "locationCode", "locationName"]
                    ),
                    this._readEntitySet(
                        "/DestinationStorageLocations",
                        ["ID", "locationCode", "locationName"]
                    )
                ]).then(function (aResults) {

                    var mPlants = {};

                    // Assigned plants for the logged-in Store Manager
                    that._assignedPlantIDs = aResults[0].map(
                        function (oPlant) {
                            return oPlant.ID;
                        }
                    );

                    // Source and destination plant names
                    aResults[0].concat(aResults[1]).forEach(
                        function (oPlant) {
                            var sPlantName =
                                oPlant.plantCode + " - " + oPlant.plantName;

                            mPlants[oPlant.ID] = sPlantName;
                            that._plantMap[oPlant.ID] = sPlantName;
                        }
                    );

                    Object.keys(mPlants).forEach(function (sPlantID) {
                        var sPlantName = mPlants[sPlantID];

                        that.byId("filterSourcePlant").addItem(
                            new Item({
                                key: sPlantID,
                                text: sPlantName
                            })
                        );

                        that.byId("filterDestinationPlant").addItem(
                            new Item({
                                key: sPlantID,
                                text: sPlantName
                            })
                        );
                    });

                    // Source and destination storage locations
                    aResults[2].concat(aResults[3]).forEach(
                        function (oLocation) {
                            that._locationMap[oLocation.ID] =
                                oLocation.locationCode +
                                " - " +
                                oLocation.locationName;
                        }
                    );

                    that._masterDataLoaded = true;

                    that._applyFilters();
                    that._updateTrackingDisplay();

                }).catch(function (oError) {
                    console.error(
                        "Error loading tracking master data:",
                        oError
                    );

                    MessageBox.error(
                        "Unable to load tracking master data."
                    );
                });
            },

            onSearchTracking: function () {
                this._applyFilters();
            },

            onFilterChange: function () {
                this._applyFilters();
            },

            onResetFilters: function () {
                this.byId("searchTransfer").setValue("");
                this.byId("filterSourcePlant").setSelectedKey("");
                this.byId("filterDestinationPlant").setSelectedKey("");
                this.byId("filterStatus").setSelectedKey("");

                this._applyFilters();
            },

            _applyFilters: function () {
                var aFilters = [];

                var sTransferNumber =
                    this.byId("searchTransfer").getValue().trim();

                var sSourcePlant =
                    this.byId("filterSourcePlant").getSelectedKey();

                var sDestinationPlant =
                    this.byId("filterDestinationPlant").getSelectedKey();

                var sStatus =
                    this.byId("filterStatus").getSelectedKey();

                if (sTransferNumber) {
                    aFilters.push(
                        new Filter(
                            "transferNumber",
                            FilterOperator.Contains,
                            sTransferNumber
                        )
                    );
                }

                if (sSourcePlant) {
                    aFilters.push(
                        new Filter(
                            "sourcePlant_ID",
                            FilterOperator.EQ,
                            sSourcePlant
                        )
                    );
                }

                if (sDestinationPlant) {
                    aFilters.push(
                        new Filter(
                            "destinationPlant_ID",
                            FilterOperator.EQ,
                            sDestinationPlant
                        )
                    );
                }

                if (sStatus) {
                    aFilters.push(
                        new Filter(
                            "status",
                            FilterOperator.EQ,
                            sStatus
                        )
                    );
                }

                var oBinding = this.byId("trackingTable").getBinding("items");

                if (oBinding) {
                    oBinding.filter(aFilters);
                }
            },

            onTrackingUpdateFinished: function () {
                this._updateTrackingDisplay();
            },

            _updateTrackingDisplay: function () {
                if (!this._masterDataLoaded) {
                    return;
                }

                var oTable = this.byId("trackingTable");
                var aItems = oTable.getItems();
                var that = this;

                aItems.forEach(function (oItem) {
                    var oContext = oItem.getBindingContext();

                    if (!oContext) {
                        return;
                    }

                    var oData = oContext.getObject();
                    var aCells = oItem.getCells();

                    if (aCells.length < 7) {
                        return;
                    }

                    // Display plant names
                    aCells[1].setText(
                        that._plantMap[oData.sourcePlant_ID] ||
                        oData.sourcePlant_ID ||
                        ""
                    );

                    // Display source storage location
                    aCells[2].setText(
                        that._locationMap[oData.sourceStorageLocation_ID] ||
                        oData.sourceStorageLocation_ID ||
                        ""
                    );

                    // Display destination plant
                    aCells[3].setText(
                        that._plantMap[oData.destinationPlant_ID] ||
                        oData.destinationPlant_ID ||
                        ""
                    );

                    // Display destination storage location
                    aCells[4].setText(
                        that._locationMap[oData.destinationStorageLocation_ID] ||
                        oData.destinationStorageLocation_ID ||
                        ""
                    );

                    // Close button: RECEIVED + assigned source plant
                    var aActionButtons = aCells[6].getItems();
                    var oCloseButton = aActionButtons[1];

                    if (oCloseButton) {
                        var bCanClose =
                            String(oData.status).toUpperCase() === "RECEIVED" &&
                            that._assignedPlantIDs.includes(
                                oData.sourcePlant_ID
                            );

                        oCloseButton.setVisible(bCanClose);
                    }
                });
            },

            onRefresh: function () {
                var oBinding = this.byId("trackingTable").getBinding("items");

                if (oBinding) {
                    oBinding.refresh();
                }
            },

            onBack: function () {
                this.getOwnerComponent()
                    .getRouter()
                    .navTo("StoreManagerHome");
            },

            onViewDetails: function (oEvent) {
                var oContext = oEvent.getSource().getBindingContext();
                var sTransferID = oContext.getProperty("ID");

                this.getOwnerComponent().getRouter().navTo(
                    "TransferTrackingDetails",
                    {
                        transferID: sTransferID
                    }
                );
            },

            onCloseTransfer: function (oEvent) {
                var oContext = oEvent.getSource().getBindingContext();

                var sTransferID = oContext.getProperty("ID");
                var sStatus = oContext.getProperty("status");
                var sSourcePlantID =
                    oContext.getProperty("sourcePlant_ID");

                // Client-side validation
                var bCanClose =
                    String(sStatus).toUpperCase() === "RECEIVED" &&
                    this._assignedPlantIDs.includes(sSourcePlantID);

                if (!bCanClose) {
                    MessageBox.warning(
                        "You can only close received transfers from your assigned source plant."
                    );
                    return;
                }

                var that = this;

                MessageBox.confirm(
                    "Are you sure you want to close this transfer?",
                    {
                        title: "Close Transfer",

                        actions: [
                            MessageBox.Action.OK,
                            MessageBox.Action.CANCEL
                        ],

                        emphasizedAction: MessageBox.Action.OK,

                        onClose: async function (sAction) {
                            if (sAction !== MessageBox.Action.OK) {
                                return;
                            }

                            try {
                                var oResponse = await fetch(
                                    "/odata/v4/transfer/closeTransfer",
                                    {
                                        method: "POST",
                                        headers: {
                                            "Content-Type": "application/json",
                                            "Accept": "application/json"
                                        },
                                        credentials: "same-origin",
                                        body: JSON.stringify({
                                            transferID: sTransferID,
                                            performedBy: "StoreManager"
                                        })
                                    }
                                );

                                if (!oResponse.ok) {
                                    var sError = await oResponse.text();
                                    throw new Error(sError);
                                }

                                MessageToast.show(
                                    "Transfer closed successfully."
                                );

                                that.onRefresh();

                            } catch (oError) {
                                console.error(
                                    "Close transfer error:",
                                    oError
                                );

                                MessageBox.error(
                                    "Unable to close transfer: " +
                                    oError.message
                                );
                            }
                        }
                    }
                );
            }
        }
    );
});
