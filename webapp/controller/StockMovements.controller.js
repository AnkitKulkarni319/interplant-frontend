
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/m/Dialog",
    "sap/m/VBox",
    "sap/m/HBox",
    "sap/m/Label",
    "sap/m/Text",
    "sap/m/Button"
], function (
    Controller,
    JSONModel,
    MessageToast,
    MessageBox,
    Dialog,
    VBox,
    HBox,
    Label,
    Text,
    Button
) {
    "use strict";

    return Controller.extend(
        "warehouse.readonlyplanner.readonlyplanner.controller.StockMovements",
        {

            onInit: function () {

                this._allMovements = [];
                this._materialMap = {};
                this._searchText = "";

                this.getView().setModel(new JSONModel({
                    totalRecords: 0,
                    results: [],

                    movementTypes: [
                        { key: "ALL", text: "All Movement Types" }
                    ],

                    stockCategories: [
                        { key: "ALL", text: "All Categories" }
                    ],

                    selectedMovementType: "ALL",
                    selectedStockCategory: "ALL"

                }), "movements");

                this._loadMovements();
            },

            _loadMovements: async function () {

                var oModel = this.getOwnerComponent().getModel();

                if (!oModel) {
                    MessageBox.error(
                        "InventoryService model was not found."
                    );
                    return;
                }

                this.getView().setBusy(true);

                try {

                    var oMovementBinding =
                        oModel.bindList("/StockMovements");

                    var oMaterialBinding =
                        oModel.bindList("/Materials");

                    var aResults = await Promise.all([
                        oMovementBinding.requestContexts(0, 1000),
                        oMaterialBinding.requestContexts(0, 1000)
                    ]);

                    var aMaterials = aResults[1].map(
                        function (oContext) {
                            return oContext.getObject();
                        }
                    );

                    var aMovements = aResults[0].map(
                        function (oContext) {
                            return oContext.getObject();
                        }
                    );

                    this._materialMap = {};

                    aMaterials.forEach(function (oMaterial) {

                        this._materialMap[oMaterial.ID] = {
                            materialCode: oMaterial.materialCode,
                            description: oMaterial.description,
                            category: oMaterial.category
                        };

                    }.bind(this));

                    this._allMovements = aMovements.map(
                        function (oMovement) {

                            var oMaterial =
                                this._materialMap[oMovement.material_ID] || {};

                            return {
                                ID: oMovement.ID,
                                material_ID: oMovement.material_ID,
                                materialCode: oMaterial.materialCode || "",
                                materialDescription: oMaterial.description || "",
                                materialCategory: oMaterial.category || "",
                                movementType: oMovement.movementType || "",
                                stockCategory: oMovement.stockCategory || "",
                                referenceNumber: oMovement.referenceNumber || "",
                                quantity: oMovement.quantity,
                                batchNumber: oMovement.batchNumber || "",
                                createdAt: oMovement.createdAt
                            };

                        }.bind(this)
                    );

                    this._loadFilterValues();
                    this._applyFilters();

                    MessageToast.show(
                        "Stock movement records loaded."
                    );

                } catch (oError) {

                    console.error(
                        "Stock movement loading error:",
                        oError
                    );

                    MessageBox.error(
                        "Unable to load stock movement records. Check the browser console."
                    );

                } finally {

                    this.getView().setBusy(false);

                }
            },

            _loadFilterValues: function () {

                var aMovementTypes = [];
                var aStockCategories = [];

                this._allMovements.forEach(function (oMovement) {

                    if (
                        oMovement.movementType &&
                        aMovementTypes.indexOf(oMovement.movementType) === -1
                    ) {
                        aMovementTypes.push(oMovement.movementType);
                    }

                    if (
                        oMovement.stockCategory &&
                        aStockCategories.indexOf(oMovement.stockCategory) === -1
                    ) {
                        aStockCategories.push(oMovement.stockCategory);
                    }

                });

                aMovementTypes.sort();
                aStockCategories.sort();

                var aMovementTypeItems = [
                    { key: "ALL", text: "All Movement Types" }
                ];

                var aStockCategoryItems = [
                    { key: "ALL", text: "All Categories" }
                ];

                aMovementTypes.forEach(function (sType) {
                    aMovementTypeItems.push({
                        key: sType,
                        text: sType
                    });
                });

                aStockCategories.forEach(function (sCategory) {
                    aStockCategoryItems.push({
                        key: sCategory,
                        text: sCategory
                    });
                });

                var oMovementModel =
                    this.getView().getModel("movements");

                oMovementModel.setProperty(
                    "/movementTypes",
                    aMovementTypeItems
                );

                oMovementModel.setProperty(
                    "/stockCategories",
                    aStockCategoryItems
                );
            },

            onFilterChange: function () {
                this._applyFilters();
            },

            onSearch: function (oEvent) {

                this._searchText =
                    oEvent.getParameter("newValue") ||
                    oEvent.getParameter("query") ||
                    "";

                this._applyFilters();
            },

            _applyFilters: function () {

                var oMovementModel =
                    this.getView().getModel("movements");

                var sMovementType =
                    oMovementModel.getProperty(
                        "/selectedMovementType"
                    );

                var sStockCategory =
                    oMovementModel.getProperty(
                        "/selectedStockCategory"
                    );

                var sSearch =
                    this._searchText.toLowerCase().trim();

                var aFilteredMovements =
                    this._allMovements.filter(function (oMovement) {

                        var bMovementTypeMatch =
                            sMovementType === "ALL" ||
                            oMovement.movementType === sMovementType;

                        var bStockCategoryMatch =
                            sStockCategory === "ALL" ||
                            oMovement.stockCategory === sStockCategory;

                        var sSearchData = [
                            oMovement.movementType,
                            oMovement.stockCategory,
                            oMovement.referenceNumber,
                            oMovement.materialCode,
                            oMovement.materialDescription,
                            oMovement.batchNumber
                        ].join(" ").toLowerCase();

                        var bSearchMatch =
                            !sSearch ||
                            sSearchData.indexOf(sSearch) !== -1;

                        return (
                            bMovementTypeMatch &&
                            bStockCategoryMatch &&
                            bSearchMatch
                        );
                    });

                oMovementModel.setProperty(
                    "/results",
                    aFilteredMovements
                );

                oMovementModel.setProperty(
                    "/totalRecords",
                    aFilteredMovements.length
                );
            },

            onResetFilters: function () {

                var oMovementModel =
                    this.getView().getModel("movements");

                oMovementModel.setProperty(
                    "/selectedMovementType",
                    "ALL"
                );

                oMovementModel.setProperty(
                    "/selectedStockCategory",
                    "ALL"
                );

                this._searchText = "";

                this.byId("movementSearch").setValue("");

                this._applyFilters();

                MessageToast.show(
                    "Filters reset successfully."
                );
            },

            onRefresh: function () {

                var oMovementModel =
                    this.getView().getModel("movements");

                oMovementModel.setProperty(
                    "/selectedMovementType",
                    "ALL"
                );

                oMovementModel.setProperty(
                    "/selectedStockCategory",
                    "ALL"
                );

                this._searchText = "";
                this.byId("movementSearch").setValue("");

                this._loadMovements();
            },

            onMovementPress: function (oEvent) {

                var oContext = oEvent.getSource()
                    .getBindingContext("movements");

                if (!oContext) {
                    return;
                }

                this._showMaterialDetails(oContext.getObject());
            },

            _showMaterialDetails: function (oMovement) {

                var sMovementDate = "Not available";

                if (oMovement.createdAt) {
                    sMovementDate = new Date(
                        oMovement.createdAt
                    ).toLocaleString();
                }

                var aDetails = [
                    {
                        label: "Material Code",
                        value: oMovement.materialCode || "Not available"
                    },
                    {
                        label: "Material Description",
                        value: oMovement.materialDescription || "Not available"
                    },
                    {
                        label: "Material Category",
                        value: oMovement.materialCategory || "Not available"
                    },
                    {
                        label: "Batch Number",
                        value: oMovement.batchNumber || "Not available"
                    },
                    {
                        label: "Movement Type",
                        value: oMovement.movementType || "Not available"
                    },
                    {
                        label: "Stock Category",
                        value: oMovement.stockCategory || "Not available"
                    },
                    {
                        label: "Quantity",
                        value: oMovement.quantity !== undefined &&
                            oMovement.quantity !== null
                            ? String(oMovement.quantity)
                            : "Not available"
                    },
                    {
                        label: "Reference Number",
                        value: oMovement.referenceNumber || "Not available"
                    },
                    {
                        label: "Movement Date",
                        value: sMovementDate
                    }
                ];

                var aRows = [];

                aDetails.forEach(function (oDetail) {

                    var oLabel = new Label({
                        text: oDetail.label,
                        width: "10rem"
                    });

                    var oValue = new Text({
                        text: oDetail.value,
                        wrapping: true,
                        width: "100%"
                    });

                    var oRow = new HBox({
                        width: "100%",
                        alignItems: "Start",
                        items: [
                            oLabel,
                            oValue
                        ]
                    });

                    oRow.addStyleClass(
                        "sapUiSmallMarginBottom"
                    );

                    aRows.push(oRow);
                });

                var oDetailsBox = new VBox({
                    width: "100%",
                    items: aRows
                });

                oDetailsBox.addStyleClass(
                    "sapUiSmallMargin"
                );

                var oDialog = new Dialog({

                    title: "Material Details",
                    contentWidth: "38rem",

                    content: [
                        oDetailsBox
                    ],

                    beginButton: new Button({

                        text: "Close",

                        press: function () {
                            oDialog.close();
                        }

                    }),

                    afterClose: function () {
                        oDialog.destroy();
                    }

                });

                this.getView().addDependent(oDialog);
                oDialog.open();
            }

        }
    );
});
