
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageBox) {
    "use strict";

    return Controller.extend(
        "warehouse.readonlyplanner.readonlyplanner.controller.PlannerHome",
        {

            onInit: function () {

                this.getView().setModel(new JSONModel({

                    stockRecords: 0,
                    lowStockMaterials: 0,
                    transferRequests: 0,
                    pendingApprovals: 0,

                    unrestrictedStock: 0,
                    reservedStock: 0,
                    qualityStock: 0,
                    blockedStock: 0,

                    draftTransfers: 0,
                    pendingTransfers: 0,
                    approvedTransfers: 0,
                    pickingTransfers: 0,
                    dispatchedTransfers: 0,
                    partiallyDispatchedTransfers: 0,
                    partiallyReceivedTransfers: 0,
                    receivedTransfers: 0,
                    closedTransfers: 0,
                    rejectedTransfers: 0

                }), "dashboard");

                this._loadDashboardData();
            },

            // Dashboard Navigation

            onNavigateToStockOverview: function () {

                this.getOwnerComponent()
                    .getRouter()
                    .navTo("StockOverview");

            },

            onNavigateToLowStock: function () {

                this.getOwnerComponent()
                    .getRouter()
                    .navTo("LowStockMonitoring");

            },

            onNavigateToTransferMonitoring: function () {

                this.getOwnerComponent()
                    .getRouter()
                    .navTo("TransferMonitoring");

            },

            // Load Dashboard Data

            _loadDashboardData: async function () {

                var oInventoryModel =
                    this.getOwnerComponent().getModel();

                var oTransferModel =
                    this.getOwnerComponent().getModel("transfer");

                if (!oInventoryModel || !oTransferModel) {

                    MessageBox.error(
                        "Inventory or Transfer model was not found. Check manifest.json."
                    );

                    return;
                }

                this.getView().setBusy(true);

                var oDashboard =
                    this.getView().getModel("dashboard");

                var aErrors = [];

                try {

                    // Load Stock Balances

                    try {

                        var oStockBinding = oInventoryModel.bindList(
                            "/StockBalances",
                            null,
                            [],
                            [],
                            {
                                $select: "ID,unrestrictedQty,reservedQty,qualityQty,blockedQty"
                            }
                        );

                        var aStockContexts =
                            await oStockBinding.requestContexts(0, 1000);

                        var aStockRecords = aStockContexts.map(
                            function (oContext) {
                                return oContext.getObject();
                            }
                        );

                        var nUnrestricted = 0;
                        var nReserved = 0;
                        var nQuality = 0;
                        var nBlocked = 0;

                        aStockRecords.forEach(function (oStock) {

                            nUnrestricted += Number(
                                oStock.unrestrictedQty || 0
                            );

                            nReserved += Number(
                                oStock.reservedQty || 0
                            );

                            nQuality += Number(
                                oStock.qualityQty || 0
                            );

                            nBlocked += Number(
                                oStock.blockedQty || 0
                            );

                        });

                        oDashboard.setProperty(
                            "/stockRecords",
                            aStockRecords.length
                        );

                        oDashboard.setProperty(
                            "/unrestrictedStock",
                            nUnrestricted
                        );

                        oDashboard.setProperty(
                            "/reservedStock",
                            nReserved
                        );

                        oDashboard.setProperty(
                            "/qualityStock",
                            nQuality
                        );

                        oDashboard.setProperty(
                            "/blockedStock",
                            nBlocked
                        );

                    } catch (oError) {

                        console.error(
                            "Dashboard stock loading error:",
                            oError
                        );

                        aErrors.push("Stock balances");

                    }

                    // Load Low Stock Materials

                    try {

                        var oLowStockFunction =
                            oInventoryModel.bindContext(
                                "/getLowStock(...)"
                            );

                        await oLowStockFunction.execute();

                        var oLowStockResult =
                            oLowStockFunction.getBoundContext().getObject();

                        var aLowStock = [];

                        if (Array.isArray(oLowStockResult)) {

                            aLowStock = oLowStockResult;

                        } else if (
                            oLowStockResult &&
                            Array.isArray(oLowStockResult.value)
                        ) {

                            aLowStock = oLowStockResult.value;

                        } else if (
                            oLowStockResult &&
                            Array.isArray(oLowStockResult.results)
                        ) {

                            aLowStock = oLowStockResult.results;

                        }

                        oDashboard.setProperty(
                            "/lowStockMaterials",
                            aLowStock.length
                        );

                    } catch (oError) {

                        console.error(
                            "Dashboard low stock loading error:",
                            oError
                        );

                        aErrors.push("Low stock materials");

                    }

                    // Load Transfer Requests

                    try {

                        var oTransferBinding =
                            oTransferModel.bindList(
                                "/TransferRequests"
                            );

                        var aTransferContexts =
                            await oTransferBinding.requestContexts(0, 1000);

                        var aTransfers = aTransferContexts.map(
                            function (oContext) {
                                return oContext.getObject();
                            }
                        );

                        var oStatusCounts = {
                            DRAFT: 0,
                            PENDING_APPROVAL: 0,
                            APPROVED: 0,
                            PICKING: 0,
                            DISPATCHED: 0,
                            PARTIALLY_DISPATCHED: 0,
                            PARTIALLY_RECEIVED: 0,
                            RECEIVED: 0,
                            CLOSED: 0,
                            REJECTED: 0
                        };

                        aTransfers.forEach(function (oTransfer) {

                            var sStatus = String(
                                oTransfer.status || ""
                            ).toUpperCase();

                            if (
                                Object.prototype.hasOwnProperty.call(
                                    oStatusCounts,
                                    sStatus
                                )
                            ) {
                                oStatusCounts[sStatus]++;
                            }

                        });

                        oDashboard.setProperty(
                            "/transferRequests",
                            aTransfers.length
                        );

                        oDashboard.setProperty(
                            "/pendingApprovals",
                            oStatusCounts.PENDING_APPROVAL
                        );

                        oDashboard.setProperty(
                            "/draftTransfers",
                            oStatusCounts.DRAFT
                        );

                        oDashboard.setProperty(
                            "/pendingTransfers",
                            oStatusCounts.PENDING_APPROVAL
                        );

                        oDashboard.setProperty(
                            "/approvedTransfers",
                            oStatusCounts.APPROVED
                        );

                        oDashboard.setProperty(
                            "/pickingTransfers",
                            oStatusCounts.PICKING
                        );

                        oDashboard.setProperty(
                            "/dispatchedTransfers",
                            oStatusCounts.DISPATCHED
                        );

                        oDashboard.setProperty(
                            "/partiallyDispatchedTransfers",
                            oStatusCounts.PARTIALLY_DISPATCHED
                        );

                        oDashboard.setProperty(
                            "/partiallyReceivedTransfers",
                            oStatusCounts.PARTIALLY_RECEIVED
                        );

                        oDashboard.setProperty(
                            "/receivedTransfers",
                            oStatusCounts.RECEIVED
                        );

                        oDashboard.setProperty(
                            "/closedTransfers",
                            oStatusCounts.CLOSED
                        );

                        oDashboard.setProperty(
                            "/rejectedTransfers",
                            oStatusCounts.REJECTED
                        );

                    } catch (oError) {

                        console.error(
                            "Dashboard transfer loading error:",
                            oError
                        );

                        aErrors.push("Transfer requests");

                    }

                } finally {

                    this.getView().setBusy(false);

                }

                if (aErrors.length > 0) {

                    MessageBox.warning(
                        "Some dashboard information could not be loaded: " +
                        aErrors.join(", ") +
                        ". Check the browser console."
                    );

                }

            }

        }
    );
});
