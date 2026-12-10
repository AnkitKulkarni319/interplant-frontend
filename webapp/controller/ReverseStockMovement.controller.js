
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (Controller, JSONModel, MessageBox, MessageToast) {
    "use strict";

    return Controller.extend(
        "interplant.inventorycontroller.inventorycontroller.controller.ReverseStockMovement",
        {

            onInit: function () {
                var oModel = new JSONModel({
                    reason: "",
                    movementID: "",
                    movements: [],
                    allMovements: [],
                    movementReasons: [],
                    selectedMovement: null
                });

                this.getView().setModel(oModel, "reversal");

                this._loadDropdownData();
            },

            _readEntity: async function (sPath) {
                var oModel = this.getOwnerComponent().getModel();

                if (!oModel) {
                    throw new Error(
                        "Default OData model is not configured in the component."
                    );
                }

                var oBinding = oModel.bindList(sPath);

                try {
                    var aContexts = await oBinding.requestContexts(0, 1000);

                    return aContexts.map(function (oContext) {
                        return oContext.getObject();
                    });

                } finally {
                    oBinding.destroy();
                }
            },

            _loadDropdownData: async function () {
                var oData = this.getView().getModel("reversal");

                try {
                    var [
                        aMovements,
                        aReasons,
                        aMaterials,
                        aPlants
                    ] = await Promise.all([
                        this._readEntity("/StockMovements"),
                        this._readEntity("/MovementReasons"),
                        this._readEntity("/Materials"),
                        this._readEntity("/Plants")
                    ]);

                    var oMaterialMap = {};
                    var oPlantMap = {};
                    var oReversedMovements = {};

                    aMaterials.forEach(function (oMaterial) {
                        oMaterialMap[oMaterial.ID] = oMaterial.description;
                    });

                    aPlants.forEach(function (oPlant) {
                        oPlantMap[oPlant.ID] = oPlant.plantCode;
                    });

                    // Identify movements that already have a reversal.
                    aMovements.forEach(function (oMovement) {
                        if (oMovement.reversalOf_ID) {
                            oReversedMovements[oMovement.reversalOf_ID] = true;
                        }
                    });

                    var aValidTypes = [
                        "RECEIPT",
                        "ISSUE",
                        "TRANSFER_DISPATCH",
                        "TRANSFER_RECEIPT",
                        "ADJUSTMENT_IN",
                        "ADJUSTMENT_OUT"
                    ];

                    var aEligibleMovements = aMovements.filter(function (oMovement) {
                        return aValidTypes.includes(oMovement.movementType) &&
                            !oMovement.reversalOf_ID &&
                            !oReversedMovements[oMovement.ID];
                    });

                    aEligibleMovements = aEligibleMovements.map(function (oMovement) {
                        return Object.assign({}, oMovement, {
                            materialName:
                                oMaterialMap[oMovement.material_ID] ||
                                "Unknown Material",

                            plantName:
                                oPlantMap[oMovement.plant_ID] ||
                                "Unknown Plant",

                            movementDate: oMovement.createdAt
                                ? new Date(oMovement.createdAt).toLocaleString()
                                : ""
                        });
                    });

                    // Latest movements first.
                    aEligibleMovements.sort(function (a, b) {
                        return new Date(b.createdAt || 0) -
                            new Date(a.createdAt || 0);
                    });

                    var aFormattedReasons = aReasons.map(function (oReason) {
                        return {
                            ID: oReason.ID,
                            reasonCode: oReason.reasonCode,
                            description: oReason.description
                        };
                    });

                    // Show all eligible movements initially.
                    oData.setProperty("/allMovements", aEligibleMovements);
                    oData.setProperty("/movements", aEligibleMovements);
                    oData.setProperty("/movementReasons", aFormattedReasons);

                    oData.setProperty("/reason", "");
                    oData.setProperty("/movementID", "");
                    oData.setProperty("/selectedMovement", null);

                    var oTable = this.byId("movementTable");

                    if (oTable) {
                        oTable.removeSelections(true);
                    }

                } catch (oError) {
                    MessageBox.error(
                        "Unable to load stock movements: " +
                        (oError.message || "Unknown error")
                    );
                }
            },

            onReasonChange: function (oEvent) {
                var sReason = oEvent.getParameter("selectedItem")
                    ? oEvent.getParameter("selectedItem").getKey()
                    : "";

                var oData = this.getView().getModel("reversal");

                var aAllMovements = oData.getProperty("/allMovements");

                var aMovementTypes = [];

                switch (sReason) {

                    case "INITIAL_STOCK":
                        aMovementTypes = ["RECEIPT"];
                        break;

                    case "PRODUCTION_ISSUE":
                        aMovementTypes = ["ISSUE"];
                        break;

                    case "PARTIAL_DISPATCH":
                        aMovementTypes = ["TRANSFER_DISPATCH"];
                        break;

                    case "DAMAGE_IN_TRANSIT":
                        aMovementTypes = ["TRANSFER_RECEIPT"];
                        break;

                    case "STOCK_ADJUSTMENT":
                        aMovementTypes = [
                            "ADJUSTMENT_IN",
                            "ADJUSTMENT_OUT"
                        ];
                        break;

                    default:
                        aMovementTypes = [];
                }

                var aFilteredMovements = !sReason
                    ? aAllMovements
                    : aAllMovements.filter(function (oMovement) {
                        return aMovementTypes.includes(oMovement.movementType);
                    });

                oData.setProperty("/movements", aFilteredMovements);
                oData.setProperty("/movementID", "");
                oData.setProperty("/selectedMovement", null);

                var oTable = this.byId("movementTable");

                if (oTable) {
                    oTable.removeSelections(true);
                }
            },

            onMovementSelect: function (oEvent) {
                var oItem = oEvent.getParameter("listItem");

                if (!oItem) {
                    return;
                }

                var oMovement = oItem
                    .getBindingContext("reversal")
                    .getObject();

                var oData = this.getView().getModel("reversal");

                oData.setProperty("/movementID", oMovement.ID);
                oData.setProperty("/selectedMovement", oMovement);
            },

            onClear: function () {
                var oData = this.getView().getModel("reversal");

                oData.setProperty("/reason", "");
                oData.setProperty("/movementID", "");
                oData.setProperty("/selectedMovement", null);

                oData.setProperty(
                    "/movements",
                    oData.getProperty("/allMovements")
                );

                var oTable = this.byId("movementTable");

                if (oTable) {
                    oTable.removeSelections(true);
                }
            },

            onRefresh: function () {
                this._loadDropdownData();
            },

            _createUUID: function () {
                if (typeof crypto !== "undefined" && crypto.randomUUID) {
                    return crypto.randomUUID();
                }

                return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(
                    /[xy]/g,
                    function (c) {
                        var r = Math.random() * 16 | 0;
                        var v = c === "x" ? r : (r & 0x3 | 0x8);

                        return v.toString(16);
                    }
                );
            },

            onReverseMovement: function () {
                var oData = this.getView().getModel("reversal");

                var sMovementID = oData.getProperty("/movementID");
                var sReason = oData.getProperty("/reason");

                if (!sMovementID) {
                    MessageToast.show("Please select a stock movement.");
                    return;
                }

                if (!sReason) {
                    MessageToast.show("Please select a reversal reason.");
                    return;
                }

                MessageBox.confirm(
                    "Are you sure you want to reverse this stock movement?",
                    {
                        title: "Confirm Reversal",

                        actions: [
                            MessageBox.Action.YES,
                            MessageBox.Action.NO
                        ],

                        emphasizedAction: MessageBox.Action.YES,

                        onClose: function (sAction) {
                            if (sAction === MessageBox.Action.YES) {
                                this._executeReverseMovement(
                                    sMovementID,
                                    sReason
                                );
                            }
                        }.bind(this)
                    }
                );
            },

  
_executeReverseMovement: async function (sMovementID, sReason) {
    var oModel = this.getOwnerComponent().getModel();

    try {
        // CAP local mock authentication user
        var sPerformedBy = "varunpatelhr@laderatechnology.com";

        var oAction = oModel.bindContext("/reverseMovement(...)");

        oAction.setParameter("movementID", sMovementID);
        oAction.setParameter("performedBy", sPerformedBy);
        oAction.setParameter("reason", sReason);
        oAction.setParameter("idempotencyKey", this._createUUID());

        await oAction.execute();

        MessageToast.show("Stock movement reversed successfully.");

        await this._loadDropdownData();

    } catch (oError) {
        console.error("Reverse movement error:", oError);

        MessageBox.error(
            "Unable to reverse stock movement: " +
            (oError.message || "Unknown error")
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
