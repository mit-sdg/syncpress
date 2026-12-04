import { compute, view, where } from "@mit-sdg/sync-engine/language";
import { computations as C, concepts as K } from "@syncpress/concepts";

export const RouteOwnerLabel = view("display label for (owner)", ({ owner }, { label }, { file, redirect, from, series, name, page, number }) => [
  where(K.Filing._files({}).is({ file, path: label }), compute(C.routeOwnerForFile, { file }, owner)),
  where(K.Redirecting._all({}).is({ redirect, from }), compute(C.routeOwnerForRedirect, { redirect }, owner), compute(C.redirectDisplayLabel, { from }, label)),
  where(K.Paginating._allSeries({}).is({ series, name }), K.Paginating._pages({ series }).is({ page, number }),
    compute(C.routeOwnerForPage, { page }, owner), compute(C.paginationSourcePath, { name, number }, label)),
]).optional();
