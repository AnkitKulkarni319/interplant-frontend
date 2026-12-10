
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (
    Controller,
    JSONModel,
    MessageBox,
    MessageToast
) {
    "use strict";

    return Controller.extend(
        "interplant.inventorycontroller.inventorycontroller.controller.StockAdjustment",
        {

            onInit: function () {
                var oModel = new JSONModel({
                    stockBalanceID: "",
                    stockCategory: "UNRESTRICTED",
                    adjustmentType: "INCREASE",
                    quantity: "",
                    movementReasonID: "",
                    referenceNumber: "",

                    stockBalances: [],
                    allMovementReasons: [],
                    movementReasons: [],

                    currentStockText:
                        "Select a stock balance to view its quantity."
                });

                this.getView().setModel(oModel, "adjustment");

                // Handle adjustment type changes without XML changes.
                this.byId("adjustmentType").attachChange(
                    this.onAdjustmentTypeChange,
                    this
                );

                this._loadDropdownData();
            },

            _readEntity: async function (sPath) {
                var oResponse = await fetch(sPath, {
                    method: "GET",
                    headers: {
                        "Accept": "application/json"
                    }
                });

                if (!oResponse.ok) {
                    throw new Error("Unable to load data: " + sPath);
                }

                var oData = await oResponse.json();

                return oData.value || [];
            },

            _loadDropdownData: async function () {
                var oModel = this.getView().getModel("adjustment");

                try {
                    var aResults = await Promise.all([
                        this._readEntity(
                            "/odata/v4/inventory/StockBalances" +
                            "?$expand=material,plant,storageLocation,storageBin"
                        ),

                        this._readEntity(
                            "/odata/v4/inventory/MovementReasons"
                        )
                    ]);

                    var aStockBalances = aResults[0];
                    var aMovementReasons = aResults[1];

                    var aMappedBalances = aStockBalances.map(function (oItem) {
                        var sMaterial =
                            oItem.material?.materialCode || "Unknown Material";

                        var sDescription =
                            oItem.material?.description || "";

                        var sPlant =
                            oItem.plant?.plantCode || "";

                        var sLocation =
                            oItem.storageLocation?.locationCode || "";

                        var sBin =
                            oItem.storageBin?.binCode || "";

                        var sBatch =
                            oItem.batchNumber || "";

                        return {
                            ID: oItem.ID,
                            materialCode: sMaterial,
                            materialDescription: sDescription,
                            plantCode: sPlant,
                            storageLocation: sLocation,
                            storageBin: sBin,
                            batchNumber: sBatch,

                            unrestrictedQty: Number(oItem.unrestrictedQty || 0),
                            reservedQty: Number(oItem.reservedQty || 0),
                            qualityQty: Number(oItem.qualityQty || 0),
                            blockedQty: Number(oItem.blockedQty || 0),

                            displayText:
                                sMaterial +
                                (sDescription ? " - " + sDescription : "") +
                                " | Plant: " + sPlant +
                                " | Location: " + sLocation +
                                " | Bin: " + sBin +
                                " | Batch: " + sBatch
                        };
                    });

                    var aMappedReasons = aMovementReasons.map(function (oItem) {
                        return {
                            ID: oItem.ID,
                            reasonCode: oItem.reasonCode,
                            description:
                                (oItem.reasonCode || "") +
                                " - " +
                                (oItem.description || "")
                        };
                    });

                    oModel.setProperty(
                        "/stockBalances",
                        aMappedBalances
                    );

                    // Keep the complete list for filtering.
                    oModel.setProperty(
                        "/allMovementReasons",
                        aMappedReasons
                    );

                    this._filterMovementReasons();

                    this._updateCurrentQuantity();

                } catch (oError) {
                    MessageBox.error(
                        "Failed to load stock adjustment data: " +
                        oError.message
                    );
                }
            },

            _filterMovementReasons: function () {
                var oModel = this.getView().getModel("adjustment");

                var sAdjustmentType =
                    oModel.getProperty("/adjustmentType");

                var aAllReasons =
                    oModel.getProperty("/allMovementReasons") || [];

                var aAllowedReasons = [];

                if (sAdjustmentType === "INCREASE") {
                    aAllowedReasons = [
                        "INITIAL_STOCK",
                        "STOCK_ADJUSTMENT"
                    ];
                } else if (sAdjustmentType === "DECREASE") {
                    aAllowedReasons = [
                        "PRODUCTION_ISSUE",
                        "PARTIAL_DISPATCH",
                        "DAMAGE_IN_TRANSIT",
                        "STOCK_ADJUSTMENT"
                    ];
                }

                var aFilteredReasons = aAllReasons.filter(function (oReason) {
                    return aAllowedReasons.includes(oReason.reasonCode);
                });

                oModel.setProperty(
                    "/movementReasons",
                    aFilteredReasons
                );

                // Clear an existing reason if it is invalid for the new type.
                var sSelectedReason =
                    oModel.getProperty("/movementReasonID");

                var bReasonAllowed = aFilteredReasons.some(function (oReason) {
                    return oReason.ID === sSelectedReason;
                });

                if (sSelectedReason && !bReasonAllowed) {
                    oModel.setProperty("/movementReasonID", "");

                    this.byId("movementReasonSelect").setSelectedKey("");
                }
            },

            onAdjustmentTypeChange: function () {
                this._filterMovementReasons();
            },

            _getSelectedStockBalance: function () {
                var oModel = this.getView().getModel("adjustment");

                var sStockBalanceID =
                    oModel.getProperty("/stockBalanceID");

                var aStockBalances =
                    oModel.getProperty("/stockBalances") || [];

                return aStockBalances.find(function (oItem) {
                    return oItem.ID === sStockBalanceID;
                });
            },

            _updateCurrentQuantity: function () {
                var oModel = this.getView().getModel("adjustment");

                var oStock = this._getSelectedStockBalance();

                if (!oStock) {
                    oModel.setProperty(
                        "/currentStockText",
                        "Select a stock balance to view its quantity."
                    );
                    return;
                }

                var sCategory =
                    oModel.getProperty("/stockCategory");

                var nQuantity = 0;

                if (sCategory === "UNRESTRICTED") {
                    nQuantity = oStock.unrestrictedQty;
                } else if (sCategory === "QUALITY") {
                    nQuantity = oStock.qualityQty;
                } else if (sCategory === "BLOCKED") {
                    nQuantity = oStock.blockedQty;
                }

                oModel.setProperty(
                    "/currentStockText",
                    "Current " + sCategory +
                    " Quantity: " + nQuantity +
                    " | Reserved Quantity: " + oStock.reservedQty
                );
            },

            onStockChange: function () {
                this._updateCurrentQuantity();
            },

            onCategoryChange: function () {
                this._updateCurrentQuantity();
            },

            _resetForm: function () {
                var oModel = this.getView().getModel("adjustment");

                oModel.setProperty("/stockBalanceID", "");
                oModel.setProperty("/stockCategory", "UNRESTRICTED");
                oModel.setProperty("/adjustmentType", "INCREASE");
                oModel.setProperty("/quantity", "");
                oModel.setProperty("/movementReasonID", "");
                oModel.setProperty("/referenceNumber", "");

                oModel.setProperty(
                    "/currentStockText",
                    "Select a stock balance to view its quantity."
                );

                this.byId("stockBalanceSelect").setSelectedKey("");
                this.byId("stockCategory").setSelectedKey("UNRESTRICTED");
                this.byId("adjustmentType").setSelectedKey("INCREASE");
                this.byId("adjustmentQuantity").setValue("");
                this.byId("movementReasonSelect").setSelectedKey("");
                this.byId("referenceNumber").setValue("");

                this._filterMovementReasons();
            },

            onClear: function () {
                this._resetForm();

                MessageToast.show("Form cleared");
            },

            onRefresh: function () {
                this._resetForm();
                this._loadDropdownData();

                MessageToast.show("Stock data refreshed");
            },

            onPostAdjustment: async function () {
                var oModel = this.getView().getModel("adjustment");

                var sStockBalanceID =
                    oModel.getProperty("/stockBalanceID");

                var sStockCategory =
                    oModel.getProperty("/stockCategory");

                var sAdjustmentType =
                    oModel.getProperty("/adjustmentType");

                var nQuantity =
                    Number(oModel.getProperty("/quantity"));

                var sMovementReasonID =
                    oModel.getProperty("/movementReasonID");

                var sReferenceNumber =
                    oModel.getProperty("/referenceNumber");

                var oStock = this._getSelectedStockBalance();

                if (!sStockBalanceID || !oStock) {
                    MessageBox.warning("Please select a stock balance.");
                    return;
                }

                if (!sStockCategory || !sAdjustmentType) {
                    MessageBox.warning(
                        "Please select the stock category and adjustment type."
                    );
                    return;
                }

                if (!Number.isFinite(nQuantity) || nQuantity <= 0) {
                    MessageBox.warning(
                        "Please enter a valid quantity greater than zero."
                    );
                    return;
                }

                if (!sMovementReasonID) {
                    MessageBox.warning(
                        "Please select a movement reason."
                    );
                    return;
                }

                // Validate that the selected reason matches the adjustment type.
                var aAllowedReasons =
                    sAdjustmentType === "INCREASE"
                        ? ["INITIAL_STOCK", "STOCK_ADJUSTMENT"]
                        : [
                            "PRODUCTION_ISSUE",
                            "PARTIAL_DISPATCH",
                            "DAMAGE_IN_TRANSIT",
                            "STOCK_ADJUSTMENT"
                        ];

                var aAllReasons =
                    oModel.getProperty("/allMovementReasons") || [];

                var oSelectedReason = aAllReasons.find(function (oReason) {
                    return oReason.ID === sMovementReasonID;
                });

                if (
                    !oSelectedReason ||
                    !aAllowedReasons.includes(oSelectedReason.reasonCode)
                ) {
                    MessageBox.warning(
                        "Please select a movement reason suitable for " +
                        sAdjustmentType.toLowerCase() + "."
                    );
                    return;
                }

                var nCurrentQuantity = 0;

                if (sStockCategory === "UNRESTRICTED") {
                    nCurrentQuantity = oStock.unrestrictedQty;
                } else if (sStockCategory === "QUALITY") {
                    nCurrentQuantity = oStock.qualityQty;
                } else if (sStockCategory === "BLOCKED") {
                    nCurrentQuantity = oStock.blockedQty;
                }

                if (
                    sAdjustmentType === "DECREASE" &&
                    nQuantity > nCurrentQuantity
                ) {
                    MessageBox.warning(
                        "Adjustment quantity cannot exceed the current " +
                        sStockCategory.toLowerCase() +
                        " stock quantity."
                    );
                    return;
                }

                var sPerformedBy = "InventoryController";

                try {
                    if (
                        sap.ushell &&
                        sap.ushell.Container &&
                        sap.ushell.Container.getUser
                    ) {
                        sPerformedBy =
                            sap.ushell.Container.getUser().getId() ||
                            sPerformedBy;
                    }
                } catch (e) {
                    // Keep fallback user value.
                }

                var sIdempotencyKey =
                    window.crypto &&
                    window.crypto.randomUUID
                        ? window.crypto.randomUUID()
                        : String(Date.now()) + "-" +
                          Math.random().toString(36).substring(2);

                var oPayload = {
                    stockBalanceID: sStockBalanceID,
                    stockCategory: sStockCategory,
                    adjustmentType: sAdjustmentType,
                    quantity: nQuantity,
                    movementReasonID: sMovementReasonID,
                    performedBy: sPerformedBy,
                    referenceNumber:
                        sReferenceNumber || "STOCK-ADJUSTMENT",
                    idempotencyKey: sIdempotencyKey
                };

                try {
                    var oResponse = await fetch(
                        "/odata/v4/inventory/adjustStock",
                        {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json",
                                "Accept": "application/json"
                            },
                            body: JSON.stringify(oPayload)
                        }
                    );

                    var oResult = {};

                    try {
                        oResult = await oResponse.json();
                    } catch (e) {
                        // The action may return an empty response.
                    }

                    if (!oResponse.ok) {
                        throw new Error(
                            oResult.error?.message ||
                            "Stock adjustment failed."
                        );
                    }

                    MessageBox.success(
                        "Stock adjustment posted successfully.",
                        {
                            onClose: function () {
                                this._resetForm();
                                this._loadDropdownData();
                            }.bind(this)
                        }
                    );

                } catch (oError) {
                    MessageBox.error(
                        "Unable to post stock adjustment: " +
                        oError.message
                    );
                }
            },

            onNavBack: function () {
                this.getOwnerComponent()
                    .getRouter()
                    .navTo("InventoryControllerHome");
            }

        }
    );
});
