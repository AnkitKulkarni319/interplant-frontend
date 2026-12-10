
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
        "warehouse.readonlyplanner.readonlyplanner.controller.TransferMonitoring",
        {

            onInit: function () {
                this._allTransfers = [];
                this._allRows = [];
                this._searchText = "";

                this.getView().setModel(new JSONModel({
                    totalRecords: 0,
                    results: []
                }), "transfer");

                this.getView().setModel(new JSONModel({
                    statuses: [{
                        key: "",
                        text: "All Statuses"
                    }]
                }), "filters");

                this._loadTransfers();
            },

            _readList: async function (oModel, sPath) {
                var oBinding = oModel.bindList(sPath);

                var aContexts = await oBinding.requestContexts(0, 1000);

                return aContexts.map(function (oContext) {
                    return oContext.getObject();
                });
            },

            _loadTransfers: async function () {
                var oTransferModel =
                    this.getOwnerComponent().getModel("transfer");

                var oInventoryModel =
                    this.getOwnerComponent().getModel();

                if (!oTransferModel || !oInventoryModel) {
                    MessageBox.error(
                        "TransferService or InventoryService model was not found."
                    );
                    return;
                }

                this.getView().setBusy(true);

                try {
                    var aResults = await Promise.all([

                        this._readList(
                            oTransferModel,
                            "/TransferRequests"
                        ),

                        this._readList(
                            oTransferModel,
                            "/TransferItems"
                        ),

                        this._readList(
                            oInventoryModel,
                            "/Materials"
                        )

                    ]);

                    this._allTransfers = aResults[0];

                    var aItems = aResults[1];
                    var aMaterials = aResults[2];

                    // Check actual fields returned by Transfer Service
                    console.log(
                        "Transfer Request Data:",
                        this._allTransfers
                    );

                    // Material Map
                    var mMaterials = {};

                    aMaterials.forEach(function (oMaterial) {
                        mMaterials[oMaterial.ID] =
                            oMaterial.materialCode ||
                            oMaterial.description ||
                            oMaterial.ID;
                    });

                    // Build Transfer Item Rows
                    this._allRows = [];

                    this._allTransfers.forEach(function (oTransfer) {
                        var aTransferItems = aItems.filter(function (oItem) {
                            return oItem.transfer_ID === oTransfer.ID;
                        });

                        var oCommonData = {
                            transfer_ID: oTransfer.ID,

                            transferNumber:
                                oTransfer.transferNumber || "",

                            sourcePlantName:
                                oTransfer.sourcePlantName ||
                                oTransfer.sourcePlant ||
                                oTransfer.sourcePlant_ID ||
                                "Not available",

                            destinationPlantName:
                                oTransfer.destinationPlantName ||
                                oTransfer.destinationPlant ||
                                oTransfer.destinationPlant_ID ||
                                "Not available",

                            sourceStorageLocationName:
                                oTransfer.sourceStorageLocationName ||
                                oTransfer.sourceStorageLocation ||
                                oTransfer.sourceStorageLocation_ID ||
                                "Not available",

                            destinationStorageLocationName:
                                oTransfer.destinationStorageLocationName ||
                                oTransfer.destinationStorageLocation ||
                                oTransfer.destinationStorageLocation_ID ||
                                "Not available",

                            status: oTransfer.status || "",
                            createdAt: oTransfer.createdAt || ""
                        };

                        if (aTransferItems.length > 0) {
                            aTransferItems.forEach(function (oItem) {
                                var oRow = Object.assign({}, oCommonData);

                                oRow.materialCode =
                                    mMaterials[oItem.material_ID] ||
                                    oItem.material_ID ||
                                    "Not available";

                                oRow.batchNumber =
                                    oItem.batchNumber || "Not available";

                                oRow.requestedQty =
                                    oItem.requestedQty || 0;

                                oRow.dispatchedQty =
                                    oItem.dispatchedQty || 0;

                                oRow.receivedQty =
                                    oItem.receivedQty || 0;

                                oRow.damagedQty =
                                    oItem.damagedQty || 0;

                                this._allRows.push(oRow);
                            }, this);
                        } else {
                            var oEmptyRow = Object.assign({}, oCommonData);

                            oEmptyRow.materialCode = "No items";
                            oEmptyRow.batchNumber = "-";
                            oEmptyRow.requestedQty = 0;
                            oEmptyRow.dispatchedQty = 0;
                            oEmptyRow.receivedQty = 0;
                            oEmptyRow.damagedQty = 0;

                            this._allRows.push(oEmptyRow);
                        }
                    }, this);

                    this._updateTransferStatuses();
                    this._updateStatusOptions();
                    this._applyFilters();

                    MessageToast.show("Transfer requests loaded.");

                } catch (oError) {
                    console.error(
                        "Transfer monitoring error:",
                        oError
                    );

                    MessageBox.error(
                        "Unable to load transfer requests. Check the browser console."
                    );

                } finally {
                    this.getView().setBusy(false);
                }
            },

            _updateTransferStatuses: function () {
                this._allRows.forEach(function (oTransfer) {
                    var sStatus = String(
                        oTransfer.status || ""
                    ).toUpperCase();

                    if (sStatus === "PENDING_APPROVAL") {
                        oTransfer.statusState = "Warning";
                    } else if (sStatus === "APPROVED") {
                        oTransfer.statusState = "Success";
                    } else if (
                        sStatus === "DISPATCHED" ||
                        sStatus === "PARTIALLY_DISPATCHED" ||
                        sStatus === "PARTIALLY_RECEIVED" ||
                        sStatus === "RECEIVED"
                    ) {
                        oTransfer.statusState = "Information";
                    } else if (
                        sStatus === "REJECTED" ||
                        sStatus === "CANCELLED"
                    ) {
                        oTransfer.statusState = "Error";
                    } else {
                        oTransfer.statusState = "None";
                    }
                });
            },

            _updateStatusOptions: function () {
                var aStatuses = [{
                    key: "",
                    text: "All Statuses"
                }];

                var aExistingStatuses = [];

                this._allTransfers.forEach(function (oTransfer) {
                    var sStatus = oTransfer.status || "";

                    if (
                        sStatus &&
                        aExistingStatuses.indexOf(sStatus) === -1
                    ) {
                        aExistingStatuses.push(sStatus);

                        aStatuses.push({
                            key: sStatus,
                            text: sStatus.replace(/_/g, " ")
                        });
                    }
                });

                this.getView().getModel("filters").setProperty(
                    "/statuses",
                    aStatuses
                );
            },

            onSearch: function (oEvent) {
                this._searchText =
                    oEvent.getParameter("newValue") ||
                    oEvent.getParameter("query") ||
                    "";

                this._applyFilters();
            },

            onFilterChange: function () {
                this._applyFilters();
            },

            _applyFilters: function () {
                var sSearch = this._searchText.toLowerCase().trim();

                var oStatusFilter = this.byId("statusFilter");

                var sStatus = oStatusFilter
                    ? oStatusFilter.getSelectedKey()
                    : "";

                var aFiltered = this._allRows.filter(function (oTransfer) {
                    var bSearchMatch =
                        !sSearch ||
                        String(oTransfer.transferNumber || "")
                            .toLowerCase().includes(sSearch) ||
                        String(oTransfer.sourcePlantName || "")
                            .toLowerCase().includes(sSearch) ||
                        String(oTransfer.destinationPlantName || "")
                            .toLowerCase().includes(sSearch) ||
                        String(oTransfer.sourceStorageLocationName || "")
                            .toLowerCase().includes(sSearch) ||
                        String(oTransfer.destinationStorageLocationName || "")
                            .toLowerCase().includes(sSearch) ||
                        String(oTransfer.materialCode || "")
                            .toLowerCase().includes(sSearch) ||
                        String(oTransfer.batchNumber || "")
                            .toLowerCase().includes(sSearch);

                    var bStatusMatch =
                        !sStatus || oTransfer.status === sStatus;

                    return bSearchMatch && bStatusMatch;
                });

                this.getView().getModel("transfer").setProperty(
                    "/results",
                    aFiltered
                );

                this.getView().getModel("transfer").setProperty(
                    "/totalRecords",
                    aFiltered.length
                );
            },

            onResetFilters: function () {
                this._searchText = "";

                var oSearch = this.byId("transferSearch");
                if (oSearch) {
                    oSearch.setValue("");
                }

                var oStatus = this.byId("statusFilter");
                if (oStatus) {
                    oStatus.setSelectedKey("");
                }

                this._applyFilters();

                MessageToast.show("Filters reset successfully.");
            },

            onRefresh: function () {
                this._searchText = "";

                var oSearch = this.byId("transferSearch");
                if (oSearch) {
                    oSearch.setValue("");
                }

                var oStatus = this.byId("statusFilter");
                if (oStatus) {
                    oStatus.setSelectedKey("");
                }

                this._loadTransfers();
            },

            onTransferPress: function (oEvent) {
                var oContext = oEvent.getSource()
                    .getBindingContext("transfer");

                if (!oContext) {
                    return;
                }

                this._showTransferDetails(oContext.getObject());
            },

            _showTransferDetails: function (oTransfer) {
                var sCreatedAt = "Not available";

                if (oTransfer.createdAt) {
                    sCreatedAt = new Date(
                        oTransfer.createdAt
                    ).toLocaleString();
                }

                var aDetails = [
                    {
                        label: "Transfer Number",
                        value: oTransfer.transferNumber
                    },
                    {
                        label: "Source Plant",
                        value: oTransfer.sourcePlantName
                    },
                    {
                        label: "Destination Plant",
                        value: oTransfer.destinationPlantName
                    },
                    {
                        label: "Source Storage Location",
                        value: oTransfer.sourceStorageLocationName
                    },
                    {
                        label: "Destination Storage Location",
                        value: oTransfer.destinationStorageLocationName
                    },
                    {
                        label: "Material",
                        value: oTransfer.materialCode
                    },
                    {
                        label: "Batch Number",
                        value: oTransfer.batchNumber
                    },
                    {
                        label: "Requested Quantity",
                        value: oTransfer.requestedQty
                    },
                    {
                        label: "Dispatched Quantity",
                        value: oTransfer.dispatchedQty
                    },
                    {
                        label: "Received Quantity",
                        value: oTransfer.receivedQty
                    },
                    {
                        label: "Damaged Quantity",
                        value: oTransfer.damagedQty
                    },
                    {
                        label: "Status",
                        value: String(
                            oTransfer.status || ""
                        ).replace(/_/g, " ")
                    },
                    {
                        label: "Created At",
                        value: sCreatedAt
                    }
                ];

                var aRows = [];

                aDetails.forEach(function (oDetail) {
                    var oLabel = new Label({
                        text: oDetail.label,
                        width: "12rem"
                    });

                    var oValue = new Text({
                        text: String(
                            oDetail.value === undefined ||
                            oDetail.value === null ||
                            oDetail.value === ""
                                ? "Not available"
                                : oDetail.value
                        ),
                        wrapping: true,
                        width: "100%"
                    });

                    var oRow = new HBox({
                        width: "100%",
                        alignItems: "Start",
                        items: [oLabel, oValue]
                    });

                    oRow.addStyleClass("sapUiSmallMarginBottom");
                    aRows.push(oRow);
                });

                var oDetailsBox = new VBox({
                    width: "100%",
                    items: aRows
                });

                oDetailsBox.addStyleClass("sapUiSmallMargin");

                var oDialog = new Dialog({
                    title: "Transfer Item Details",
                    contentWidth: "40rem",
                    content: [oDetailsBox],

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
