
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend(
        "warehouse.warehouseoperator.controller.GoodsReceipt",
        {

            onInit: function () {

                var oModel = new JSONModel({
                    transfers: [],
                    filteredTransfers: [],
                    sourcePlants: [],
                    destinationPlants: [],
                    items: [],
                    bins: [],
                    reasons: [],
                    selectedVisible: false,
                    canReceiveVisible: false
                });

                this.getView().setModel(oModel, "receipt");

                this._selectedTransfer = null;

                this.loadPage();
            },

            // -----------------------------------------
            // GET Request
            // -----------------------------------------

            _get: async function (sUrl) {

                var oResponse = await fetch(sUrl, {
                    method: "GET",
                    headers: {
                        "Accept": "application/json"
                    },
                    credentials: "same-origin"
                });

                if (!oResponse.ok) {
                    var sError = await oResponse.text();
                    throw new Error(sError || "Unable to load data");
                }

                return oResponse.json();
            },

            // -----------------------------------------
            // POST Request
            // -----------------------------------------

            _post: async function (sUrl, oPayload) {

                var oResponse = await fetch(sUrl, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Accept": "application/json"
                    },
                    credentials: "same-origin",
                    body: JSON.stringify(oPayload)
                });

                if (!oResponse.ok) {
                    var sError = await oResponse.text();
                    throw new Error(sError || "Request failed");
                }

                return oResponse.json();
            },

            // -----------------------------------------
            // Load Goods Receipt Page
            // -----------------------------------------

            loadPage: async function () {

                var oModel = this.getView().getModel("receipt");

                try {

                    oModel.setProperty("/selectedVisible", false);
                    oModel.setProperty("/canReceiveVisible", false);
                    oModel.setProperty("/items", []);
                    oModel.setProperty("/bins", []);
                    oModel.setProperty("/reasons", []);

                    this._selectedTransfer = null;

                   var sFilter =
    "status eq 'DISPATCHED' or " +
    "status eq 'PARTIALLY_DISPATCHED' or " +
    "status eq 'PARTIALLY_RECEIVED' or " +
    "status eq 'RECEIVED' or " +
    "status eq 'CLOSED'";

                    var aResults = await Promise.all([

                        this._get(
                            "/odata/v4/transfer/TransferRequests?$filter=" +
                            encodeURIComponent(sFilter)
                        ),

                        this._get(
                            "/odata/v4/inventory/Plants"
                        ),

                        this._get(
                            "/odata/v4/inventory/StorageLocations"
                        )

                    ]);

                    var aTransfers = aResults[0].value || [];
                    var aPlants = aResults[1].value || [];
                    var aLocations = aResults[2].value || [];

                    var mPlants = {};
                    var mLocations = {};

                    // Plant Map

                    aPlants.forEach(function (oPlant) {

                        mPlants[oPlant.ID] =
                            (oPlant.plantCode || "") +
                            (oPlant.plantName
                                ? " - " + oPlant.plantName
                                : "");
                    });

                    // Storage Location Map

                    aLocations.forEach(function (oLocation) {

                        mLocations[oLocation.ID] =
                            oLocation.locationCode ||
                            oLocation.storageLocationCode ||
                            oLocation.locationName ||
                            oLocation.storageLocationName ||
                            oLocation.name ||
                            oLocation.ID;
                    });

                    // Map Transfer Plant Names

                    aTransfers.forEach(function (oTransfer) {

                        oTransfer.sourcePlant =
                            oTransfer.sourcePlantName ||
                            mPlants[oTransfer.sourcePlant_ID] ||
                            oTransfer.sourcePlant_ID;

                        oTransfer.destinationPlant =
                            oTransfer.destinationPlantName ||
                            mPlants[oTransfer.destinationPlant_ID] ||
                            oTransfer.destinationPlant_ID;

                        oTransfer.sourceStorageLocation =
                            oTransfer.sourceStorageLocationName ||
                            mLocations[oTransfer.sourceStorageLocation_ID] ||
                            oTransfer.sourceStorageLocation_ID;

                        oTransfer.destinationStorageLocation =
                            oTransfer.destinationStorageLocationName ||
                            mLocations[oTransfer.destinationStorageLocation_ID] ||
                            oTransfer.destinationStorageLocation_ID;
                    });

                    // Build Source Plant Dropdown

                    var oSourcePlantMap = {};
                    var oDestinationPlantMap = {};

                    aTransfers.forEach(function (oTransfer) {

                        if (oTransfer.sourcePlant_ID) {
                            oSourcePlantMap[oTransfer.sourcePlant_ID] =
                                oTransfer.sourcePlant;
                        }

                        if (oTransfer.destinationPlant_ID) {
                            oDestinationPlantMap[oTransfer.destinationPlant_ID] =
                                oTransfer.destinationPlant;
                        }
                    });

                    var aSourcePlants =
                        Object.keys(oSourcePlantMap).map(function (sID) {
                            return {
                                ID: sID,
                                name: oSourcePlantMap[sID]
                            };
                        });

                    var aDestinationPlants =
                        Object.keys(oDestinationPlantMap).map(function (sID) {
                            return {
                                ID: sID,
                                name: oDestinationPlantMap[sID]
                            };
                        });

                    oModel.setProperty("/sourcePlants", aSourcePlants);
                    oModel.setProperty("/destinationPlants", aDestinationPlants);
                    oModel.setProperty("/transfers", aTransfers);

                    this._applyFilters();

                    console.log("Goods Receipt transfers:", aTransfers);

                } catch (oError) {

                    console.error("Goods Receipt load error:", oError);

                    MessageBox.error(
                        "Unable to load dispatched transfers: " +
                        oError.message
                    );
                }
            },

            // -----------------------------------------
            // Apply Plant Filters
            // -----------------------------------------

            onFilterChange: function () {
                this._applyFilters();
            },

            _applyFilters: function () {

                var oView = this.getView();
                var oModel = oView.getModel("receipt");

                var sSourcePlant =
                    oView.byId("sourcePlantFilter").getSelectedKey();

                var sDestinationPlant =
                    oView.byId("destinationPlantFilter").getSelectedKey();

                var aTransfers = oModel.getProperty("/transfers") || [];

                var aFilteredTransfers = aTransfers.filter(function (oTransfer) {

                    var bSourceMatch =
                        !sSourcePlant ||
                        oTransfer.sourcePlant_ID === sSourcePlant;

                    var bDestinationMatch =
                        !sDestinationPlant ||
                        oTransfer.destinationPlant_ID === sDestinationPlant;

                    return bSourceMatch && bDestinationMatch;
                });

                oModel.setProperty("/filteredTransfers", aFilteredTransfers);
            },

            // -----------------------------------------
            // Reset Filters
            // -----------------------------------------

            onResetFilters: function () {

                this.getView()
                    .byId("sourcePlantFilter")
                    .setSelectedKey("");

                this.getView()
                    .byId("destinationPlantFilter")
                    .setSelectedKey("");

                this._applyFilters();
            },

            // -----------------------------------------
            // Select Transfer
            // -----------------------------------------

            onTransferSelect: async function (oEvent) {

                var oSelectedRow = oEvent.getParameter("listItem");

                if (!oSelectedRow) {
                    return;
                }

                var oTransfer = oSelectedRow
                    .getBindingContext("receipt")
                    .getObject();

                await this._applyTransferSelection(oTransfer);
            },

            // -----------------------------------------
            // Load Selected Transfer Details
            // -----------------------------------------

            _applyTransferSelection: async function (oTransfer) {

                var oModel = this.getView().getModel("receipt");

                this._selectedTransfer = oTransfer;

                var sStatus = String(oTransfer.status).toUpperCase();

var bReceived =
    sStatus === "RECEIVED" || sStatus === "CLOSED";

                // Hide form while details are loading

                oModel.setProperty("/selectedVisible", false);
                oModel.setProperty("/canReceiveVisible", false);

                oModel.setProperty("/items", []);
                oModel.setProperty("/bins", []);
                oModel.setProperty("/reasons", []);

                if (bReceived) {
                    return;
                }

                try {

                    var aResults = await Promise.all([

                        this._get(
                            "/odata/v4/transfer/TransferItems?$filter=" +
                            encodeURIComponent(
                                "transfer_ID eq " + oTransfer.ID
                            )
                        ),

                        this._get(
                            "/odata/v4/inventory/Materials"
                        ),

                        this._get(
                            "/odata/v4/inventory/StorageBins?$filter=" +
                            encodeURIComponent(
                                "storageLocation_ID eq " +
                                oTransfer.destinationStorageLocation_ID
                            )
                        ),

                        this._get(
                            "/odata/v4/inventory/MovementReasons"
                        )

                    ]);

                    var aItems = aResults[0].value || [];
                    var aMaterials = aResults[1].value || [];
                    var aBins = aResults[2].value || [];
                    var aReasons = aResults[3].value || [];

                    // Material Map

                    var mMaterials = {};

                    aMaterials.forEach(function (oMaterial) {

                        mMaterials[oMaterial.ID] =
                            oMaterial.materialCode ||
                            oMaterial.code ||
                            oMaterial.name ||
                            oMaterial.description ||
                            oMaterial.ID;
                    });

                    // Transfer Item Labels

                    aItems.forEach(function (oItem) {

                        var sMaterial =
                            mMaterials[oItem.material_ID] ||
                            oItem.material_ID ||
                            "";

                        oItem.itemLabel =
                            sMaterial +
                            " | Batch: " +
                            (oItem.batchNumber || "-") +
                            " | Requested: " +
                            (oItem.requestedQty || 0) +
                            " | Dispatched: " +
                            (oItem.dispatchedQty || 0);
                    });

                    // Destination Bin Labels

                    aBins.forEach(function (oBin) {

                        oBin.label =
                            (oBin.binCode || oBin.ID) +
                            (oBin.description
                                ? " - " + oBin.description
                                : "");
                    });

                    // Movement Reason Labels

                    aReasons.forEach(function (oReason) {

                        oReason.label =
                            oReason.reasonCode ||
                            oReason.code ||
                            oReason.description ||
                            oReason.name ||
                            oReason.ID;
                    });

                    oModel.setProperty("/items", aItems);
                    oModel.setProperty("/bins", aBins);
                    oModel.setProperty("/reasons", aReasons);

                    // Show receipt form only if items and destination bins exist

                    if (aItems.length > 0 && aBins.length > 0) {

                        oModel.setProperty("/selectedVisible", true);
                        oModel.setProperty("/canReceiveVisible", true);

                    } else {

                        oModel.setProperty("/selectedVisible", false);
                        oModel.setProperty("/canReceiveVisible", false);

                        if (aBins.length === 0) {
                            MessageToast.show(
                                "You are not the receiver of the selected Transfer."
                            );
                        }
                    }

                } catch (oError) {

                    console.error("Transfer selection error:", oError);

                    MessageBox.error(
                        "Unable to load transfer details: " +
                        oError.message
                    );
                }
            },

            // -----------------------------------------
            // Receive Goods
            // -----------------------------------------

            onReceive: async function () {

                var oView = this.getView();

                if (!this._selectedTransfer) {
                    MessageBox.warning("Please select a transfer.");
                    return;
                }

                if (
                    String(this._selectedTransfer.status).toUpperCase() ===
                    "RECEIVED"
                ) {
                    MessageBox.warning(
                        "This transfer is already received."
                    );
                    return;
                }

                var sItemID =
                    oView.byId("receiptItemSelect").getSelectedKey();

                var sBinID =
                    oView.byId("destinationBinSelect").getSelectedKey();

                var sReasonID =
                    oView.byId("discrepancySelect").getSelectedKey();

                var nGoodQty =
                    Number(oView.byId("goodQty").getValue());

                var nDamagedQty =
                    Number(oView.byId("damagedQty").getValue());

                if (!sItemID) {
                    MessageBox.warning("Please select a transfer item.");
                    return;
                }

                if (!sBinID) {
                    MessageBox.warning("Please select a destination storage bin.");
                    return;
                }

                if (
                    isNaN(nGoodQty) ||
                    isNaN(nDamagedQty) ||
                    nGoodQty < 0 ||
                    nDamagedQty < 0 ||
                    (nGoodQty + nDamagedQty) <= 0
                ) {
                    MessageBox.warning(
                        "Please enter valid good and damaged quantities."
                    );
                    return;
                }

                var oPayload = {

                    transferID: this._selectedTransfer.ID,
                    itemID: sItemID,
                    goodQty: nGoodQty,
                    damagedQty: nDamagedQty,
                    destinationStorageBinID: sBinID,
                    discrepancyReasonID: sReasonID || null,
                    performedBy: "WarehouseOperator",
                    idempotencyKey:
                        "GR-" + Date.now() + "-" +
                        Math.floor(Math.random() * 100000)
                };

                try {

                    await this._post(
                        "/odata/v4/transfer/receiveTransfer",
                        oPayload
                    );

                    MessageToast.show(
                        "Goods receipt recorded successfully."
                    );

                    oView.byId("goodQty").setValue("0");
                    oView.byId("damagedQty").setValue("0");

                    await this._refreshSelectedTransfer();

                } catch (oError) {

                    console.error("Goods receipt error:", oError);

                    MessageBox.error(
                        "Goods receipt failed: " + oError.message
                    );
                }
            },

            // -----------------------------------------
            // Refresh Selected Transfer
            // -----------------------------------------

            _refreshSelectedTransfer: async function () {

                var sTransferID =
                    this._selectedTransfer &&
                    this._selectedTransfer.ID;

                await this.loadPage();

                if (!sTransferID) {
                    return;
                }

                var oModel = this.getView().getModel("receipt");

                var aTransfers = oModel.getProperty("/transfers") || [];

                var oUpdatedTransfer = aTransfers.find(function (oTransfer) {
                    return oTransfer.ID === sTransferID;
                });

                if (oUpdatedTransfer) {
                    await this._applyTransferSelection(oUpdatedTransfer);
                }
            },

            // -----------------------------------------
            // Close Transfer
            // -----------------------------------------

            onCloseTransfer: async function () {

                if (!this._selectedTransfer) {
                    MessageBox.warning("Please select a transfer.");
                    return;
                }

                if (
                    String(this._selectedTransfer.status).toUpperCase() !==
                    "RECEIVED"
                ) {
                    MessageBox.warning(
                        "Only received transfers can be closed."
                    );
                    return;
                }

                var oPayload = {
                    transferID: this._selectedTransfer.ID,
                    performedBy: "WarehouseOperator"
                };

                try {

                    await this._post(
                        "/odata/v4/transfer/closeTransfer",
                        oPayload
                    );

                    MessageToast.show(
                        "Transfer closed successfully."
                    );

                    await this.loadPage();

                } catch (oError) {

                    console.error("Close transfer error:", oError);

                    MessageBox.error(
                        "Unable to close transfer: " +
                        oError.message
                    );
                }
            }

        }
    );
});
